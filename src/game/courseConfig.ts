import type {
  CourseLayout,
  GateCheckpoint,
  GrassBlade,
  SpikeVertex,
} from './types';

/**
 * Full course:
 * 1) Exact traced funnel silhouette from the user's attached sketch (x = 140..2860)
 * 2) Brutal final spike chicane & hairline 28px needle gauntlet (x = 2860..4180)
 * Both top and bottom regions are filled solidly with pure black (#000000).
 */
export const WORLD = {
  /** Logical vertical height scaled cleanly to fill any portrait phone screen */
  height: 760,
  /** Bottom natural grass strip height */
  grassHeight: 74,
  /** Chicken horizontal screen anchor */
  chickenOffsetX: 112,
  /** Inner collision radius (diameter = 22px against 28px final gap -> 6px total room!) */
  chickenHitRadius: 11,
  /** Base horizontal speed at entrance */
  scrollSpeed: 156,
  /** Calm, smooth gravity paired with ultra-light micro-taps */
  gravity: 560,
  /** Very tiny, gentle upward lift per click/Space (~5.1px peak rise) */
  flapImpulse: -76,
  /** Controlled downward fall speed matching the delicate tap response */
  maxFallSpeed: 165,
  /** Total score checkpoints spanning funnel + final challenge gauntlet */
  totalGates: 12,
  /** Nominal tooth height reference */
  spikeToothHeight: 16,
  /** Dense collision profile sample spacing */
  profileStep: 2,
  /** Vertical center of the final exit ribbon */
  funnelCenterY: 352,
} as const;

const FUNNEL_START_X = 140;
const FUNNEL_END_X = 2860;
const FUNNEL_LENGTH = FUNNEL_END_X - FUNNEL_START_X;
const GAUNTLET_END_X = 4180;

// Exact digitized control points from Screenshot_2026-12-21_112826_28f5ca29.png
const TOP_SPINE_PTS: ReadonlyArray<[number, number]> = [
  [0.0, 96],
  [0.08, 130],
  [0.2, 186],
  [0.34, 240],
  [0.48, 276],
  [0.62, 298],
  [0.74, 314],
  [0.83, 319],
  [0.91, 320],
  [0.952, 320],
  [0.976, 300],
  [1.0, 256],
];

const BOTTOM_SPINE_PTS: ReadonlyArray<[number, number]> = [
  [0.0, 640],
  [0.06, 582],
  [0.14, 524],
  [0.24, 484],
  [0.36, 452],
  [0.5, 420],
  [0.64, 392],
  [0.76, 372],
  [0.84, 367],
  [0.91, 366],
  [0.952, 366],
  [0.976, 386],
  [1.0, 428],
];

// Brutal final gauntlet waypoints after the funnel curls exit (x > 2860).
// Every upward climb slope stays <= 0.21 so rapid micro-taps can technically clear it,
// while tight 28-44px gaps and fast drops make beating it extraordinarily hard.
const GAUNTLET_NODES: ReadonlyArray<{ x: number; centerY: number; spineGap: number; toothH: number }> = [
  { x: 2860, centerY: 342, spineGap: 172, toothH: 0 },
  { x: 3040, centerY: 308, spineGap: 60, toothH: 8 }, // tip gap = 44px
  { x: 3260, centerY: 392, spineGap: 54, toothH: 8 }, // fast dive, tip gap = 38px
  { x: 3480, centerY: 348, spineGap: 50, toothH: 8 }, // tight climb (slope 0.20), tip gap = 34px
  { x: 3700, centerY: 394, spineGap: 48, toothH: 8 }, // sharp drop, tip gap = 32px
  { x: 3920, centerY: 352, spineGap: 45, toothH: 8 }, // climb into final needle (slope 0.19), tip gap = 29px
  { x: 4080, centerY: 352, spineGap: 44, toothH: 8 }, // razor-thin 28px needle (only 6px margin!)
  { x: 4180, centerY: 352, spineGap: 220, toothH: 0 }, // open finish flare
];

/**
 * Progressive speed ramp across the funnel & brutal final gauntlet (156 -> 222 px/s).
 */
export function getSteppedScrollSpeed(x: number): number {
  const t = clamp((x - FUNNEL_START_X) / Math.max(1, GAUNTLET_END_X - FUNNEL_START_X), 0, 1);
  return 156 + (222 - 156) * t;
}

function sampleCurve(pts: ReadonlyArray<[number, number]>, u: number): number {
  const clamped = clamp(u, 0, 1);
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][0] < clamped) {
    i++;
  }
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[Math.min(pts.length - 1, i + 1)];
  const p3 = pts[Math.min(pts.length - 1, i + 2)];

  const span = Math.max(0.0001, p2[0] - p1[0]);
  const t = clamp((clamped - p1[0]) / span, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;

  return (
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
  );
}

function sampleGauntlet(x: number): { topSpine: number; bottomSpine: number; toothH: number } {
  let i = 0;
  while (i < GAUNTLET_NODES.length - 2 && GAUNTLET_NODES[i + 1].x < x) {
    i++;
  }
  const a = GAUNTLET_NODES[i];
  const b = GAUNTLET_NODES[i + 1];
  const t = clamp((x - a.x) / Math.max(1, b.x - a.x), 0, 1);
  // Smooth cosine easing on curves so transitions feel cohesive and relentless
  const smooth = (1 - Math.cos(t * Math.PI)) * 0.5;
  const cy = a.centerY + (b.centerY - a.centerY) * smooth;
  const gap = a.spineGap + (b.spineGap - a.spineGap) * smooth;
  const toothH = a.toothH + (b.toothH - a.toothH) * smooth;
  return {
    topSpine: cy - gap * 0.5,
    bottomSpine: cy + gap * 0.5,
    toothH,
  };
}

export function buildProvisionalCourse(): CourseLayout {
  const startX = FUNNEL_START_X;
  const endX = GAUNTLET_END_X;
  const finishX = GAUNTLET_END_X - 24;

  const topSpikeStartU = 0.08;
  const bottomSpikeStartU = 0.165;
  const spikeEndU = 0.948;

  const topEdge: SpikeVertex[] = [];
  const bottomEdge: SpikeVertex[] = [];

  // 1. Exact sketch funnel top & bottom edges (x = 140 .. 2860)
  {
    let x = startX;
    let step = 0;
    while (x <= FUNNEL_END_X) {
      const u = (x - startX) / FUNNEL_LENGTH;
      const spineY = sampleCurve(TOP_SPINE_PTS, u);
      const inSpikeZone = u >= topSpikeStartU && u <= spikeEndU;

      if (!inSpikeZone) {
        topEdge.push({ x, y: spineY, isTip: false });
        x += 10;
        step = 0;
      } else {
        const p = clamp((u - topSpikeStartU) / (spikeEndU - topSpikeStartU), 0, 1);
        const halfTooth = 11 - p * 4.2;
        const toothH = 19 - p * 11;
        const isTip = step % 2 === 1;
        topEdge.push({ x, y: isTip ? spineY + toothH : spineY, isTip });
        x += halfTooth;
        step++;
      }
    }
  }

  {
    let x = startX;
    let step = 0;
    while (x <= FUNNEL_END_X) {
      const u = (x - startX) / FUNNEL_LENGTH;
      const spineY = sampleCurve(BOTTOM_SPINE_PTS, u);
      const inSpikeZone = u >= bottomSpikeStartU && u <= spikeEndU;

      if (!inSpikeZone) {
        bottomEdge.push({ x, y: spineY, isTip: false });
        x += 10;
        step = 0;
      } else {
        const p = clamp(
          (u - bottomSpikeStartU) / (spikeEndU - bottomSpikeStartU),
          0,
          1,
        );
        const halfTooth = 11 - p * 4.2;
        const toothH = 19 - p * 11;
        const isTip = step % 2 === 1;
        bottomEdge.push({ x, y: isTip ? spineY - toothH : spineY, isTip });
        x += halfTooth;
        step++;
      }
    }
  }

  // 2. Append the brutal final spike gauntlet (x = 2860 .. 4180)
  {
    let x = FUNNEL_END_X + 6;
    let step = 0;
    while (x <= GAUNTLET_END_X) {
      const sample = sampleGauntlet(x);
      const hasSpikes = x >= 2930 && x <= 4100;
      if (!hasSpikes) {
        topEdge.push({ x, y: sample.topSpine, isTip: false });
        bottomEdge.push({ x, y: sample.bottomSpine, isTip: false });
        x += 10;
        step = 0;
      } else {
        const isTip = step % 2 === 1;
        topEdge.push({
          x,
          y: isTip ? sample.topSpine + sample.toothH : sample.topSpine,
          isTip,
        });
        bottomEdge.push({
          x,
          y: isTip ? sample.bottomSpine - sample.toothH : sample.bottomSpine,
          isTip,
        });
        x += 6.8;
        step++;
      }
    }
    const last = sampleGauntlet(GAUNTLET_END_X);
    topEdge.push({ x: GAUNTLET_END_X, y: last.topSpine, isTip: false });
    bottomEdge.push({ x: GAUNTLET_END_X, y: last.bottomSpine, isTip: false });
  }

  // 12 progress checkpoints spanning both the sketch funnel (1-8) and final gauntlet (9-12)
  const gates: GateCheckpoint[] = [];
  const funnelGateCount = 8;
  for (let i = 0; i < funnelGateCount; i++) {
    const t = i / Math.max(1, funnelGateCount - 1);
    const u = 0.22 + (0.92 - 0.22) * t;
    const gx = Math.round(startX + u * FUNNEL_LENGTH);
    const topY = sampleCurve(TOP_SPINE_PTS, u);
    const bottomY = sampleCurve(BOTTOM_SPINE_PTS, u);
    gates.push({
      index: i + 1,
      x: gx,
      centerY: (topY + bottomY) * 0.5,
      gapHeight: Math.max(24, bottomY - topY),
      passed: false,
    });
  }

  const gauntletGateXs = [3040, 3360, 3700, 4050];
  for (let j = 0; j < gauntletGateXs.length; j++) {
    const gx = gauntletGateXs[j];
    const s = sampleGauntlet(gx);
    gates.push({
      index: funnelGateCount + j + 1,
      x: gx,
      centerY: (s.topSpine + s.bottomSpine) * 0.5,
      gapHeight: Math.max(24, s.bottomSpine - s.topSpine),
      passed: false,
    });
  }

  // Dense collision lookup tables directly matching every rendered black spike & curve
  const totalSamples = Math.ceil((endX - startX) / WORLD.profileStep) + 1;
  const topTipYAt = new Array<number>(totalSamples);
  const bottomTipYAt = new Array<number>(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const x = startX + i * WORLD.profileStep;
    topTipYAt[i] = samplePolylineY(topEdge, x);
    bottomTipYAt[i] = samplePolylineY(bottomEdge, x);
  }

  return {
    startX,
    finishX,
    totalGates: WORLD.totalGates,
    topEdge,
    bottomEdge,
    gates,
    profileStep: WORLD.profileStep,
    topTipYAt,
    bottomTipYAt,
  };
}

function samplePolylineY(points: SpikeVertex[], x: number): number {
  if (x <= points[0].x) return points[0].y;
  const last = points[points.length - 1];
  if (x >= last.x) return last.y;

  let lo = 0;
  let hi = points.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].x <= x) lo = mid;
    else hi = mid;
  }

  const a = points[lo];
  const b = points[hi];
  const t = clamp((x - a.x) / Math.max(0.001, b.x - a.x), 0, 1);
  return a.y + (b.y - a.y) * t;
}

/**
 * Generates simple, natural static grass blades for the background strip.
 */
export function buildGrassBlades(loopWidth = 900): GrassBlade[] {
  const blades: GrassBlade[] = [];
  const backColors = ['#4ade80', '#22c55e', '#16a34a'];
  const frontColors = ['#16a34a', '#15803d', '#22c55e'];

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let x = 0; x < loopWidth; x += 14) {
    blades.push({
      x: x + rand() * 8,
      height: 18 + rand() * 20,
      lean: (rand() - 0.5) * 14,
      width: 3 + rand() * 2,
      color: backColors[Math.floor(rand() * backColors.length)],
      phase: 0,
      layer: 'back',
    });

    if (rand() > 0.22) {
      blades.push({
        x: x + rand() * 12,
        height: 14 + rand() * 24,
        lean: (rand() - 0.5) * 16,
        width: 2.5 + rand() * 2.2,
        color: frontColors[Math.floor(rand() * frontColors.length)],
        phase: 0,
        layer: 'front',
      });
    }
  }

  return blades;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
