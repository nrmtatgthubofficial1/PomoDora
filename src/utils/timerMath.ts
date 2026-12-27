import type {
  DerivedTimerSnapshot,
  Point2D,
  TimelineSegment,
  TimerConfig,
  TimerState,
  WorldConfig,
} from '../types/state';

export function buildTimeline(config: TimerConfig, world: WorldConfig): {
  segments: TimelineSegment[];
  allSegments: TimelineSegment[];
  totalDurationMs: number;
} {
  const preMs = Math.max(0, config.preStartSeconds) * 1000;
  const focusMs = Math.max(1, config.focusMinutes) * 60 * 1000;
  const breakMs = Math.max(0, config.breakMinutes) * 60 * 1000;
  const rounds = Math.max(1, Math.min(8, config.rounds));

  const allSegments: TimelineSegment[] = [];
  const barSegments: TimelineSegment[] = [];
  let cursor = 0;

  if (preMs > 0) {
    allSegments.push({
      index: 0,
      type: 'prestart',
      legIndex: 0,
      startMs: cursor,
      endMs: cursor + preMs,
      durationMs: preMs,
      label: world.waypoints[0]?.shortLabel || 'Basecamp',
      fromWaypointIndex: 0,
      toWaypointIndex: 0,
      startFraction: 0,
      endFraction: 0,
    });
    cursor += preMs;
  }

  for (let i = 0; i < rounds; i++) {
    const startFrac = i / rounds;
    const endFrac = (i + 1) / rounds;
    const toWpIdx = Math.min(
      world.waypoints.length - 1,
      Math.round(((i + 1) / rounds) * (world.waypoints.length - 1))
    );
    const fromWpIdx = Math.min(
      world.waypoints.length - 1,
      Math.round((i / rounds) * (world.waypoints.length - 1))
    );
    const destName = world.waypoints[toWpIdx]?.shortLabel || `Waypoint ${i + 1}`;

    const focusSeg: TimelineSegment = {
      index: barSegments.length,
      type: 'focus',
      legIndex: i,
      startMs: cursor,
      endMs: cursor + focusMs,
      durationMs: focusMs,
      label: destName,
      fromWaypointIndex: fromWpIdx,
      toWaypointIndex: toWpIdx,
      startFraction: startFrac,
      endFraction: endFrac,
    };
    allSegments.push(focusSeg);
    barSegments.push(focusSeg);
    cursor += focusMs;

    const shouldAddBreak = breakMs > 0 && (i < rounds - 1 || config.includeFinalBreak);
    if (shouldAddBreak) {
      const breakSeg: TimelineSegment = {
        index: barSegments.length,
        type: 'break',
        legIndex: i,
        startMs: cursor,
        endMs: cursor + breakMs,
        durationMs: breakMs,
        label: destName,
        fromWaypointIndex: toWpIdx,
        toWaypointIndex: toWpIdx,
        startFraction: endFrac,
        endFraction: endFrac,
      };
      allSegments.push(breakSeg);
      barSegments.push(breakSeg);
      cursor += breakMs;
    }
  }

  return { segments: barSegments, allSegments, totalDurationMs: cursor };
}

export function getLiveElapsedMs(timer: TimerState, nowServerMs: number, totalDurationMs: number): number {
  if (timer.status === 'running' && timer.startedAtMs !== null) {
    return Math.max(0, Math.min(totalDurationMs, timer.elapsedMs + Math.max(0, nowServerMs - timer.startedAtMs)));
  }
  return Math.max(0, Math.min(totalDurationMs, timer.elapsedMs));
}

export function deriveTimerSnapshot(
  timer: TimerState,
  world: WorldConfig,
  nowServerMs: number
): DerivedTimerSnapshot {
  const { segments, allSegments, totalDurationMs } = buildTimeline(timer.config, world);
  const elapsedMs = getLiveElapsedMs(timer, nowServerMs, totalDurationMs);
  const isCompleted = timer.status === 'completed' || (elapsedMs >= totalDurationMs && totalDurationMs > 0);

  let active = allSegments[0];
  for (const seg of allSegments) {
    if (elapsedMs >= seg.startMs && elapsedMs < seg.endMs) {
      active = seg;
      break;
    }
    if (elapsedMs >= seg.endMs) {
      active = seg;
    }
  }

  const segmentProgress =
    active.durationMs > 0
      ? Math.max(0, Math.min(1, (elapsedMs - active.startMs) / active.durationMs))
      : 1;

  const overallProgress = totalDurationMs > 0 ? elapsedMs / totalDurationMs : 0;

  let phase: DerivedTimerSnapshot['phase'] = 'ready';
  if (isCompleted) {
    phase = 'completed';
  } else if (timer.status === 'ready' && elapsedMs === 0) {
    phase = 'ready';
  } else if (active.type === 'prestart') {
    phase = 'prestart';
  } else if (active.type === 'focus') {
    phase = 'focus';
  } else {
    phase = 'break';
  }

  let phaseLabel = 'READY';
  if (phase === 'completed') phaseLabel = 'COMPLETE';
  else if (timer.status === 'paused') phaseLabel = 'PAUSED';
  else if (phase === 'prestart') phaseLabel = 'READY';
  else if (phase === 'focus') phaseLabel = 'FOCUS';
  else if (phase === 'break') phaseLabel = 'BREAK';

  // Display clock: during READY or PRESTART show full Focus 1 length (matches original video!)
  let displayMs = active.endMs - elapsedMs;
  if (phase === 'ready' || phase === 'prestart') {
    displayMs = Math.max(1, timer.config.focusMinutes) * 60 * 1000;
  } else if (phase === 'completed') {
    displayMs = 0;
  }

  const preStartCountdownSec =
    phase === 'prestart' ? Math.max(1, Math.ceil((active.endMs - elapsedMs) / 1000)) : timer.config.preStartSeconds;

  const secondsUntilPhaseEnd =
    phase === 'completed' || phase === 'ready'
      ? 999
      : Math.max(0, Math.ceil((active.endMs - elapsedMs) / 1000));

  // Trail progress 0..1 smoothly across focus legs, resting on waypoint during breaks
  let trailProgress = 0;
  if (isCompleted) {
    trailProgress = 1;
  } else if (active.type === 'prestart') {
    trailProgress = 0;
  } else if (active.type === 'focus') {
    trailProgress = active.startFraction + (active.endFraction - active.startFraction) * segmentProgress;
  } else {
    trailProgress = active.endFraction;
  }

  // Smooth elevation curve aligned to world waypoints
  const wpCount = world.waypoints.length;
  const scaledWp = trailProgress * (wpCount - 1);
  const wpA = world.waypoints[Math.floor(scaledWp)] || world.waypoints[0];
  const wpB = world.waypoints[Math.min(wpCount - 1, Math.ceil(scaledWp))] || world.waypoints[wpCount - 1];
  const localT = scaledWp - Math.floor(scaledWp);
  const elevation = Math.round(wpA.elevation + (wpB.elevation - wpA.elevation) * localT);

  // Sub-status text faithfully matching Faye Can Focus style
  const destUpper = active.label.toUpperCase();
  const isFinalStop = active.legIndex >= timer.config.rounds - 1;
  let subStatusText = '';
  if (phase === 'ready') {
    subStatusText =
      timer.config.preStartSeconds > 0
        ? `STARTING IN ${timer.config.preStartSeconds}`
        : `NEXT  ${destUpper}`;
  } else if (phase === 'prestart') {
    subStatusText = `STARTING IN ${preStartCountdownSec}`;
  } else if (phase === 'focus') {
    subStatusText = `NEXT  ${destUpper}`;
  } else if (phase === 'break') {
    subStatusText = isFinalStop ? `AT ${destUpper}` : `RESTING AT ${destUpper}`;
  } else {
    subStatusText = `AT ${world.waypoints[wpCount - 1].shortLabel.toUpperCase()}`;
  }

  // Lighting curve matching the video:
  // Focus 1 -> dusk (0 -> 0.55)
  // Break 1 -> deepening night (0.65)
  // Focus 2 -> deep night (0.85 -> 1.1)
  // Break 2 -> late night (1.1)
  // Focus 3 -> dawn awakening (1.1 -> 1.95)
  // Final break/complete -> radiant alpenglow dawn (2.0)
  let lightingValue = 0;
  if (isCompleted) {
    lightingValue = 2;
  } else if (trailProgress < 0.333) {
    lightingValue = (trailProgress / 0.333) * 0.62;
  } else if (trailProgress < 0.666) {
    lightingValue = 0.62 + ((trailProgress - 0.333) / 0.333) * 0.48;
  } else {
    lightingValue = 1.1 + ((trailProgress - 0.666) / 0.334) * 0.9;
  }
  const lightingPhase: DerivedTimerSnapshot['lightingPhase'] =
    lightingValue < 0.58 ? 'dusk' : lightingValue < 1.38 ? 'night' : 'dawn';

  const completedFocusLegs = isCompleted
    ? timer.config.rounds
    : active.type === 'prestart'
      ? 0
      : active.type === 'break'
        ? active.legIndex + 1
        : active.legIndex;

  return {
    status: isCompleted ? 'completed' : timer.status,
    phase,
    phaseLabel,
    displayMs: Math.max(0, displayMs),
    elapsedMs,
    totalDurationMs,
    overallProgress,
    segmentProgress,
    activeSegment: active,
    segments,
    trailProgress,
    elevation,
    subStatusText,
    lightingPhase,
    lightingValue,
    preStartCountdownSec,
    secondsUntilPhaseEnd,
    currentLegIndex: active.legIndex,
    completedFocusLegs,
  };
}

export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationCompact(ms: number): string {
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Catmull-Rom spline sampling for silky organic hand-drawn route trails. */
export function sampleCatmullRom(points: Point2D[], samplesPerSegment = 14): Point2D[] {
  if (points.length < 2) return points.slice();
  const out: Point2D[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let j = 0; j < samplesPerSegment; j++) {
      const t = j / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function buildFullSampledRoute(world: WorldConfig): {
  points: Point2D[];
  cumLengths: number[];
  totalLength: number;
} {
  const raw: Point2D[] = [];
  for (const seg of world.routeSegments) {
    const sampled = sampleCatmullRom(seg, 16);
    for (const pt of sampled) {
      if (raw.length === 0) raw.push(pt);
      else {
        const last = raw[raw.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) > 0.0005) raw.push(pt);
      }
    }
  }
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < raw.length; i++) {
    total += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    cumLengths.push(total);
  }
  return { points: raw, cumLengths, totalLength: total };
}

export function samplePointAtProgress(
  route: { points: Point2D[]; cumLengths: number[]; totalLength: number },
  progress: number
): { point: Point2D; slicedPoints: Point2D[] } {
  const p = Math.max(0, Math.min(1, progress));
  if (route.points.length === 0) return { point: { x: 0.5, y: 0.5 }, slicedPoints: [] };
  if (p <= 0) return { point: route.points[0], slicedPoints: [route.points[0]] };
  if (p >= 1) return { point: route.points[route.points.length - 1], slicedPoints: route.points.slice() };

  const targetDist = route.totalLength * p;
  const sliced: Point2D[] = [route.points[0]];
  for (let i = 1; i < route.points.length; i++) {
    const prevD = route.cumLengths[i - 1];
    const currD = route.cumLengths[i];
    if (currD >= targetDist) {
      const span = currD - prevD || 1;
      const t = (targetDist - prevD) / span;
      const interp = {
        x: route.points[i - 1].x + (route.points[i].x - route.points[i - 1].x) * t,
        y: route.points[i - 1].y + (route.points[i].y - route.points[i - 1].y) * t,
      };
      sliced.push(interp);
      return { point: interp, slicedPoints: sliced };
    }
    sliced.push(route.points[i]);
  }
  return { point: route.points[route.points.length - 1], slicedPoints: sliced };
}
