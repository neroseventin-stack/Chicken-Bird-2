import { WORLD } from './courseConfig';
import type {
  ChickenState,
  CourseLayout,
  GrassBlade,
  SpikeVertex,
} from './types';

/**
 * Pure white background renderer (kept cleanly white as requested).
 */
export function renderBackground(
  ctx: CanvasRenderingContext2D,
  viewWidth: number,
  viewHeight: number,
): void {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
}

/**
 * Draws a faint centimeter ruler anchored to the WORLD coordinates along the top
 * black edge so the player clearly sees how many centimeters they have traveled.
 */
export function renderWorldRuler(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  viewWidth: number,
  originWorldX: number,
  chickenScreenX: number,
): void {
  const pxPerCm = 38;
  const maxCm = 130;

  const minWorldX = cameraX - 40;
  const maxWorldX = cameraX + viewWidth + 40;

  const startCm = Math.max(0, Math.floor((minWorldX - originWorldX) / pxPerCm));
  const endCm = Math.min(maxCm, Math.ceil((maxWorldX - originWorldX) / pxPerCm));

  ctx.save();
  ctx.font = '500 10px "Vazirmatn", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let cm = startCm; cm <= endCm; cm++) {
    const cmWorldX = originWorldX + cm * pxPerCm;
    const cmSX = cmWorldX - cameraX;

    // 1cm major tick
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cmSX, 0);
    ctx.lineTo(cmSX, 14);
    ctx.stroke();

    // Faint cm number anchored to world position
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillText(String(cm), cmSX, 15);

    // 0.5cm medium tick & subtle mm subdivisions
    if (cm < maxCm) {
      for (let mm = 1; mm < 10; mm++) {
        const mmSX = cmSX + (mm / 10) * pxPerCm;
        if (mmSX < -10 || mmSX > viewWidth + 10) continue;
        const isHalf = mm === 5;
        ctx.strokeStyle = isHalf
          ? 'rgba(255, 255, 255, 0.28)'
          : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mmSX, 0);
        ctx.lineTo(mmSX, isHalf ? 9 : 5);
        ctx.stroke();
      }
    }
  }

  // Subtle vertical pointer tick aligned with the chicken so reading current cm is instant
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(chickenScreenX, 0);
  ctx.lineTo(chickenScreenX, 26);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a completely static, simple, natural green grass background strip
 * at the bottom of the screen. Zero animation, zero sway, zero scrolling.
 */
export function renderGrass(
  ctx: CanvasRenderingContext2D,
  viewWidth: number,
  blades: GrassBlade[],
  loopWidth: number,
): void {
  const groundTopY = WORLD.height - WORLD.grassHeight;

  for (let pass = 0; pass < 2; pass++) {
    const targetLayer = pass === 0 ? 'back' : 'front';
    const baseY = pass === 0 ? groundTopY + 10 : groundTopY + 14;

    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      if (b.layer !== targetLayer) continue;

      for (let tileX = b.x; tileX < viewWidth + 30; tileX += loopWidth) {
        const tipX = tileX + b.lean;
        const tipY = baseY - b.height;

        ctx.beginPath();
        ctx.moveTo(tileX - b.width, baseY + 4);
        ctx.quadraticCurveTo(
          tileX + b.lean * 0.25,
          baseY - b.height * 0.55,
          tipX,
          tipY,
        );
        ctx.quadraticCurveTo(
          tileX + b.lean * 0.55 + b.width * 0.6,
          baseY - b.height * 0.5,
          tileX + b.width,
          baseY + 4,
        );
        ctx.closePath();
        ctx.fillStyle = b.color;
        ctx.fill();
      }
    }

    if (pass === 0) {
      const grad = ctx.createLinearGradient(0, groundTopY, 0, WORLD.height);
      grad.addColorStop(0, '#22c55e');
      grad.addColorStop(0.32, '#16a34a');
      grad.addColorStop(1, '#15803d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, groundTopY + 4, viewWidth, WORLD.grassHeight);

      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, groundTopY + 4, viewWidth, 4);
    }
  }

  ctx.fillStyle = 'rgba(20, 83, 45, 0.25)';
  ctx.fillRect(0, WORLD.height - 6, viewWidth, 6);
}

/**
 * Draws subtle static checkpoint markers and the static finish line at the flare exit.
 */
export function renderCourseMarkers(
  ctx: CanvasRenderingContext2D,
  course: CourseLayout,
  cameraX: number,
  viewWidth: number,
): void {
  for (let i = 0; i < course.gates.length; i++) {
    const g = course.gates[i];
    const sx = g.x - cameraX;
    if (sx < -40 || sx > viewWidth + 40) continue;

    const topY = g.centerY - g.gapHeight * 0.5 + 4;
    const bottomY = g.centerY + g.gapHeight * 0.5 - 4;

    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = g.passed
      ? 'rgba(34, 197, 94, 0.32)'
      : 'rgba(24, 24, 27, 0.08)';
    ctx.beginPath();
    ctx.moveTo(sx, topY);
    ctx.lineTo(sx, bottomY);
    ctx.stroke();
    ctx.restore();
  }

  // Static checkered finish ribbon right inside the flared exit curls
  const finishSX = course.finishX - cameraX;
  if (finishSX > -80 && finishSX < viewWidth + 140) {
    const topY = WORLD.funnelCenterY - 96;
    const bottomY = WORLD.funnelCenterY + 96;

    const squareSize = 12;
    const rows = Math.ceil((bottomY - topY) / squareSize);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#000000' : '#ffffff';
        const ry = topY + r * squareSize;
        const rh = Math.min(squareSize, bottomY - ry);
        ctx.fillRect(finishSX - squareSize + c * squareSize, ry, squareSize, rh);
      }
    }

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      finishSX - squareSize,
      topY,
      squareSize * 2,
      bottomY - topY,
    );

    // Static flat winner pennant
    ctx.beginPath();
    ctx.moveTo(finishSX - squareSize, topY);
    ctx.lineTo(finishSX - squareSize, topY - 28);
    ctx.lineTo(finishSX + 44, topY - 14);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
}

/**
 * Draws the exact unified pure-BLACK curved spiked funnel matching the user's sketch.
 * Crisp solid black curved spine lines with sharp connected black triangular spikes.
 */
export function renderSpikeWalls(
  ctx: CanvasRenderingContext2D,
  course: CourseLayout,
  cameraX: number,
  viewWidth: number,
): void {
  drawBlackSketchBarrier(ctx, course.topEdge, cameraX, viewWidth, 'top');
  drawBlackSketchBarrier(ctx, course.bottomEdge, cameraX, viewWidth, 'bottom');
}

function drawBlackSketchBarrier(
  ctx: CanvasRenderingContext2D,
  edge: SpikeVertex[],
  cameraX: number,
  viewWidth: number,
  side: 'top' | 'bottom',
): void {
  if (edge.length < 2) return;

  // Fill the entire outer area above the top curve and below the bottom curve with solid black
  {
    const anchorY = side === 'top' ? -40 : WORLD.height + 40;
    const first = edge[0];
    const last = edge[edge.length - 1];
    ctx.beginPath();
    ctx.moveTo(Math.min(-40, first.x - cameraX), anchorY);
    ctx.lineTo(Math.min(-40, first.x - cameraX), first.y);
    for (let i = 0; i < edge.length; i++) {
      const v = edge[i];
      if (v.isTip) continue;
      ctx.lineTo(v.x - cameraX, v.y);
    }
    ctx.lineTo(Math.max(viewWidth + 40, last.x - cameraX), last.y);
    ctx.lineTo(Math.max(viewWidth + 40, last.x - cameraX), anchorY);
    ctx.closePath();
    ctx.fillStyle = '#000000';
    ctx.fill();
  }

  const minX = cameraX - 80;
  const maxX = cameraX + viewWidth + 80;
  if (edge[edge.length - 1].x < minX || edge[0].x > maxX) return;

  let startIdx = 0;
  while (startIdx < edge.length - 2 && edge[startIdx + 1].x < minX) {
    startIdx++;
  }
  let endIdx = startIdx + 1;
  while (endIdx < edge.length - 1 && edge[endIdx].x < maxX) {
    endIdx++;
  }

  // 1. Solid black connected triangular spikes attached directly along the spine curve
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'miter';

  const triStart = Math.max(0, startIdx - 1);
  const triEnd = Math.min(edge.length - 2, endIdx);
  for (let i = triStart; i < triEnd; i++) {
    const prev = edge[i];
    const curr = edge[i + 1];
    const next = edge[i + 2];
    if (!curr.isTip) continue;

    ctx.beginPath();
    ctx.moveTo(prev.x - cameraX, prev.y);
    ctx.lineTo(curr.x - cameraX, curr.y);
    ctx.lineTo(next.x - cameraX, next.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 2. Smooth unbroken solid black outer curved spine line (bare lead-ins + exit curls)
  ctx.beginPath();
  let started = false;
  for (let i = startIdx; i <= endIdx; i++) {
    const v = edge[i];
    if (v.isTip) continue;
    const px = v.x - cameraX;
    if (!started) {
      ctx.moveTo(px, v.y);
      started = true;
    } else {
      ctx.lineTo(px, v.y);
    }
  }
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/**
 * Draws the steady cartoon chicken scaled cleanly to thread the tight funnel throat.
 */
export function renderChicken(
  ctx: CanvasRenderingContext2D,
  chicken: ChickenState,
  screenX: number,
  hue = 0,
): void {
  ctx.save();
  if (hue) ctx.filter = `hue-rotate(${hue}deg) saturate(1.12)`;
  ctx.translate(screenX, chicken.y);
  ctx.scale(0.58, 0.58);

  const outline = '#18181b';
  const strokeW = 2.8;

  // Tail feathers
  ctx.save();
  ctx.rotate(-0.16);
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.quadraticCurveTo(-29, -12, -26, -1);
  ctx.quadraticCurveTo(-32, 3, -24, 9);
  ctx.quadraticCurveTo(-20, 12, -13, 6);
  ctx.closePath();
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.lineWidth = strokeW * 0.9;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.restore();

  // Tucked orange feet
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 16);
  ctx.lineTo(-10, 23);
  ctx.lineTo(-5, 25);
  ctx.moveTo(4, 16);
  ctx.lineTo(1, 24);
  ctx.lineTo(6, 25);
  ctx.stroke();

  // Red wattle
  ctx.beginPath();
  ctx.ellipse(15, 7, 4.5, 6.2, 0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // Golden-orange beak
  ctx.beginPath();
  ctx.moveTo(15, -4);
  ctx.quadraticCurveTo(30, -1, 27, 4);
  ctx.quadraticCurveTo(21, 9, 14, 5);
  ctx.closePath();
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.lineWidth = strokeW * 0.88;
  ctx.strokeStyle = outline;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(16, 2.2);
  ctx.lineTo(25, 2.6);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#b45309';
  ctx.stroke();

  // Red comb
  ctx.beginPath();
  ctx.moveTo(-6, -15);
  ctx.quadraticCurveTo(-8, -28, -1, -24);
  ctx.quadraticCurveTo(4, -32, 9, -22);
  ctx.quadraticCurveTo(15, -26, 13, -14);
  ctx.closePath();
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.lineWidth = strokeW * 0.88;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // Plump body
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fffdf5';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(-2, 12, 22, 12, 0.08, 0, Math.PI * 2);
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 18, 0, 0, Math.PI * 2);
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // Cheek blush
  ctx.beginPath();
  ctx.ellipse(10, 4, 4.2, 2.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
  ctx.fill();

  // Steady wing
  ctx.save();
  ctx.translate(-3, 2);
  ctx.rotate(-0.12);
  ctx.beginPath();
  ctx.ellipse(-4, 2, 12, 8, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  ctx.lineWidth = strokeW * 0.85;
  ctx.strokeStyle = outline;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-6, 3, 5, 0.4, 2.4);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#d97706';
  ctx.stroke();
  ctx.restore();

  // Eye (X only on game over collision)
  const eyeX = 8.5;
  const eyeY = -5.5;
  if (!chicken.alive) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eyeX - 3.5, eyeY - 3.5);
    ctx.lineTo(eyeX + 3.5, eyeY + 3.5);
    ctx.moveTo(eyeX + 3.5, eyeY - 3.5);
    ctx.lineTo(eyeX - 3.5, eyeY + 3.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, 4.6, 5.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = outline;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(eyeX + 1.2, eyeY + 0.3, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#18181b';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(eyeX + 2.1, eyeY - 1.2, 1.05, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  ctx.restore();
}
