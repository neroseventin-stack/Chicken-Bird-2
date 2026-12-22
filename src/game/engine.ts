import {
  WORLD,
  buildGrassBlades,
  buildProvisionalCourse,
  getSteppedScrollSpeed,
} from './courseConfig';
import {
  renderBackground,
  renderChicken,
  renderCourseMarkers,
  renderGrass,
  renderSpikeWalls,
  renderWorldRuler,
} from './renderers';
import { soundEngine } from './sound';
import type {
  ChickenState,
  CourseLayout,
  GameHudSnapshot,
  GameState,
  GrassBlade,
} from './types';

const BEST_SCORE_STORAGE_KEY = 'morgh_parandeh_best_score_v1';
const GRASS_LOOP_WIDTH = 900;

export class FlyingChickenEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudChange: (snapshot: GameHudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;

  private viewWidth = 420;
  private viewHeight = WORLD.height;
  private scale = 1;
  private dpr = 1;

  private gameState: GameState = 'TITLE';
  private course: CourseLayout;
  private grassBlades: GrassBlade[];
  private chicken: ChickenState;

  private cameraX = 0;
  private score = 0;
  private bestScore = 0;
  private isNewBest = false;
  private lastProgressEmit = -1;
  private chickenHue = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudChange: (snapshot: GameHudSnapshot) => void,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.onHudChange = onHudChange;

    this.bestScore = loadBestScore();
    this.course = buildProvisionalCourse();
    this.grassBlades = buildGrassBlades(GRASS_LOOP_WIDTH);
    this.chicken = this.createInitialChicken();

    this.resize();
    this.emitHud(true);
  }

  private createInitialChicken(): ChickenState {
    return {
      x: this.getChickenAnchorX(),
      y: WORLD.funnelCenterY,
      vy: 0,
      rotation: 0,
      wingPhase: 0,
      squashX: 1,
      squashY: 1,
      blinkTimer: 0,
      isBlinking: false,
      hitFlash: 0,
      alive: true,
    };
  }

  private getChickenAnchorX(): number {
    return Math.min(Math.max(92, this.viewWidth * 0.27), 160);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const cssWidth = parent ? parent.clientWidth : window.innerWidth;
    const cssHeight = parent ? parent.clientHeight : window.innerHeight;

    const safeW = Math.max(260, cssWidth);
    const safeH = Math.max(360, cssHeight);

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(safeW * this.dpr);
    this.canvas.height = Math.round(safeH * this.dpr);
    this.canvas.style.width = `${safeW}px`;
    this.canvas.style.height = `${safeH}px`;

    this.scale = safeH / WORLD.height;
    this.viewHeight = WORLD.height;
    this.viewWidth = safeW / this.scale;

    if (this.gameState === 'TITLE') {
      this.chicken.x = this.getChickenAnchorX();
    }
  }

  public startGame(): void {
    soundEngine.unlock();
    soundEngine.stopGameOverAudio();
    this.course = buildProvisionalCourse();
    this.cameraX = 0;
    this.score = 0;
    this.isNewBest = false;
    this.lastProgressEmit = -1;

    this.chicken = this.createInitialChicken();
    this.gameState = 'PLAYING';
    this.applyControlledLift();
    this.emitHud(true);
  }

  public pause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.emitHud(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastTime = performance.now();
      this.emitHud(true);
    }
  }

  public setChickenHue(hue: number): void {
    this.chickenHue = hue;
  }

  public flap(): void {
    soundEngine.unlock();
    if (this.gameState === 'TITLE') {
      this.startGame();
      return;
    }
    if (this.gameState !== 'PLAYING' || !this.chicken.alive) {
      return;
    }
    this.applyControlledLift();
  }

  public toggleMute(): void {
    soundEngine.unlock();
    soundEngine.toggleMute();
    this.emitHud(true);
  }

  /**
   * Gentle, bounded upward step with zero rotation, squash, or extra animation.
   */
  private applyControlledLift(): void {
    this.chicken.vy = WORLD.flapImpulse;
    soundEngine.playFlap();
  }

  private update(dt: number): void {
    // TITLE, GAME_OVER, and VICTORY stay completely steady and still
    if (this.gameState !== 'PLAYING') {
      return;
    }

    // Stepped horizontal speed ramping up across each staircase tier
    const stepSpeed = getSteppedScrollSpeed(this.chicken.x);
    this.cameraX += stepSpeed * dt;
    this.chicken.x = this.cameraX + this.getChickenAnchorX();

    // Smooth, controlled, predictable vertical movement
    this.chicken.vy = Math.min(
      this.chicken.vy + WORLD.gravity * dt,
      WORLD.maxFallSpeed,
    );
    this.chicken.y += this.chicken.vy * dt;

    // Keep chicken strictly upright with no rotation or deformation
    this.chicken.rotation = 0;
    this.chicken.squashX = 1;
    this.chicken.squashY = 1;

    // Checkpoints / Scoring
    for (let i = 0; i < this.course.gates.length; i++) {
      const gate = this.course.gates[i];
      if (!gate.passed && this.chicken.x >= gate.x) {
        gate.passed = true;
        this.score += 1;
        soundEngine.playScore(this.score);
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          this.isNewBest = true;
          saveBestScore(this.bestScore);
        }
        this.emitHud(true);
      }
    }

    // Victory upon crossing the finish line
    if (this.chicken.x >= this.course.finishX) {
      this.triggerVictory();
      return;
    }

    // Collision check against top ceiling, grass floor, and unified spikes
    if (this.checkCollision()) {
      this.triggerGameOver();
      return;
    }

    const progress = clamp(
      (this.chicken.x - this.course.startX) /
        Math.max(1, this.course.finishX - this.course.startX),
      0,
      1,
    );
    if (Math.abs(progress - this.lastProgressEmit) > 0.015) {
      this.lastProgressEmit = progress;
      this.emitHud(false);
    }
  }

  private checkCollision(): boolean {
    const r = WORLD.chickenHitRadius;
    const cx = this.chicken.x;
    const cy = this.chicken.y;

    if (cy - r < 4) return true;
    if (cy + r > WORLD.height - WORLD.grassHeight + 6) return true;

    const { startX, topTipYAt, bottomTipYAt, profileStep } = this.course;
    const maxSampleIdx = topTipYAt.length - 1;
    const endX = startX + maxSampleIdx * profileStep;

    if (cx + r < startX || cx - r > endX) return false;

    const offsets: Array<[number, number]> = [
      [0, -r],
      [0, r],
      [r * 0.72, -r * 0.68],
      [r * 0.72, r * 0.68],
      [-r * 0.72, -r * 0.68],
      [-r * 0.72, r * 0.68],
      [r, 0],
      [-r, 0],
    ];

    for (let i = 0; i < offsets.length; i++) {
      const px = cx + offsets[i][0];
      const py = cy + offsets[i][1];
      if (px < startX || px > endX) continue;

      const fIdx = (px - startX) / profileStep;
      const i0 = clamp(Math.floor(fIdx), 0, maxSampleIdx);
      const i1 = Math.min(maxSampleIdx, i0 + 1);
      const t = fIdx - i0;

      const topY = topTipYAt[i0] + (topTipYAt[i1] - topTipYAt[i0]) * t;
      const bottomY =
        bottomTipYAt[i0] + (bottomTipYAt[i1] - bottomTipYAt[i0]) * t;

      if (py <= topY || py >= bottomY) {
        return true;
      }
    }

    return false;
  }

  private triggerGameOver(): void {
    this.chicken.alive = false;
    this.chicken.vy = 0;
    this.gameState = 'GAME_OVER';
    soundEngine.playHit();

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      saveBestScore(this.bestScore);
    }

    this.emitHud(true);
  }

  private triggerVictory(): void {
    this.chicken.vy = 0;
    this.gameState = 'VICTORY';
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      saveBestScore(this.bestScore);
    }
    soundEngine.playVictory();
    this.emitHud(true);
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr * this.scale, this.dpr * this.scale);

    renderBackground(ctx, this.viewWidth, this.viewHeight);
    renderCourseMarkers(ctx, this.course, this.cameraX, this.viewWidth);
    renderSpikeWalls(ctx, this.course, this.cameraX, this.viewWidth);
    // Grass is rendered completely static (never scrolls or animates)
    renderGrass(ctx, this.viewWidth, this.grassBlades, GRASS_LOOP_WIDTH);

    const chickenScreenX = this.getChickenAnchorX();
    renderChicken(ctx, this.chicken, chickenScreenX, this.chickenHue);

    // Faint world-anchored centimeter ruler on the top black background
    // so 0 cm starts right at the chicken's starting position and measures distance forward
    renderWorldRuler(
      ctx,
      this.cameraX,
      this.viewWidth,
      chickenScreenX,
      chickenScreenX,
    );

    ctx.restore();
  }

  private emitHud(force: boolean): void {
    const progress = clamp(
      (this.chicken.x - this.course.startX) /
        Math.max(1, this.course.finishX - this.course.startX),
      0,
      1,
    );
    if (!force && this.gameState === 'TITLE') return;

    this.onHudChange({
      gameState: this.gameState,
      score: this.score,
      bestScore: this.bestScore,
      totalGates: this.course.totalGates,
      progress: this.gameState === 'VICTORY' ? 1 : progress,
      distanceCm: this.cameraX / 38,
      muted: soundEngine.isMuted(),
      isNewBest: this.isNewBest,
    });
  }
}

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(value: number): void {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
  } catch {
    // ignore storage errors
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
