export type GameState = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export interface SpikeVertex {
  /** World X position of this vertex */
  x: number;
  /** World Y position of the tip (for peaks) or root (for valleys) */
  y: number;
  isTip: boolean;
}

export interface CorridorNode {
  x: number;
  /** Center Y of the safe passage corridor */
  centerY: number;
  /** Total gap height between upper and lower spike TIPS */
  gapHeight: number;
  /** Gate index if this node is a scored milestone */
  gateIndex?: number;
}

export interface GateCheckpoint {
  index: number;
  x: number;
  centerY: number;
  gapHeight: number;
  passed: boolean;
}

export interface CourseLayout {
  /** Horizontal X where the continuous spike corridor begins */
  startX: number;
  /** Horizontal X where the continuous spike corridor ends (finish line) */
  finishX: number;
  /** Total scored gates in the course */
  totalGates: number;
  /** Top unified serrated barrier polygon polyline (from left to right) */
  topEdge: SpikeVertex[];
  /** Bottom unified serrated barrier polygon polyline (from left to right) */
  bottomEdge: SpikeVertex[];
  /** Scored checkpoints spaced along the narrowing corridor */
  gates: GateCheckpoint[];
  /** Safe corridor profile sampled at regular X steps for fast collision lookup */
  profileStep: number;
  topTipYAt: number[];
  bottomTipYAt: number[];
}

export interface ChickenState {
  x: number;
  y: number;
  vy: number;
  rotation: number;
  wingPhase: number;
  squashX: number;
  squashY: number;
  blinkTimer: number;
  isBlinking: boolean;
  hitFlash: number;
  alive: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  vr: number;
  color: string;
  shape: 'feather' | 'spark' | 'confetti' | 'leaf';
}

export interface GrassBlade {
  x: number;
  height: number;
  lean: number;
  width: number;
  color: string;
  phase: number;
  layer: 'back' | 'front';
}

export interface GameHudSnapshot {
  gameState: GameState;
  score: number;
  bestScore: number;
  totalGates: number;
  progress: number; // 0..1
  distanceCm: number;
  muted: boolean;
  isNewBest: boolean;
}
