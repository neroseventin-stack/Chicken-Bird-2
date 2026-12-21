import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { FlyingChickenEngine } from './game/engine';
import { WORLD } from './game/courseConfig';
import type { GameHudSnapshot } from './game/types';

const INITIAL_HUD: GameHudSnapshot = {
  gameState: 'TITLE',
  score: 0,
  bestScore: 0,
  totalGates: WORLD.totalGates,
  progress: 0,
  distanceCm: 0,
  muted: false,
  isNewBest: false,
};

function formatPersianDigits(value: number): string {
  return value.toLocaleString('fa-IR');
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FlyingChickenEngine | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [btnPressed, setBtnPressed] = useState(false);
  const [restartCooldown, setRestartCooldown] = useState(0);
  const gameStateRef = useRef<GameHudSnapshot['gameState']>(INITIAL_HUD.gameState);
  const restartCooldownRef = useRef(0);

  useEffect(() => {
    gameStateRef.current = hud.gameState;
  }, [hud.gameState]);

  useEffect(() => {
    restartCooldownRef.current = restartCooldown;
  }, [restartCooldown]);

  useEffect(() => {
    if (hud.gameState !== 'GAME_OVER') {
      setRestartCooldown(0);
      restartCooldownRef.current = 0;
      return;
    }
    setRestartCooldown(3);
    restartCooldownRef.current = 3;
    const interval = window.setInterval(() => {
      setRestartCooldown((prev) => {
        const next = Math.max(0, prev - 1);
        restartCooldownRef.current = next;
        if (next === 0) {
          window.clearInterval(interval);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hud.gameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new FlyingChickenEngine(canvas, (snapshot) => {
      gameStateRef.current = snapshot.gameState;
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    // Desktop primary control: Space key only
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (e.repeat) return;

      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        active.blur();
      }

      setBtnPressed(true);
      const state = gameStateRef.current;
      if (state === 'TITLE' || state === 'VICTORY') {
        engineRef.current?.startGame();
      } else if (state === 'GAME_OVER') {
        if (restartCooldownRef.current <= 0) {
          engineRef.current?.startGame();
        }
      } else if (state === 'PLAYING') {
        engineRef.current?.flap();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setBtnPressed(false);
      }
    };

    const handleBlur = () => {
      setBtnPressed(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, []);

  // Mobile primary control: touch on the circular yellow button (mouse clicks ignored)
  const handleYellowButtonDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse') return;
      e.stopPropagation();
      setBtnPressed(true);
      const state = gameStateRef.current;
      if (state === 'TITLE') {
        engineRef.current?.startGame();
      } else if (state === 'PLAYING') {
        engineRef.current?.flap();
      }
    },
    [],
  );

  const handleYellowButtonUp = useCallback(() => {
    setBtnPressed(false);
  }, []);

  const handleRestart = useCallback(() => {
    if (gameStateRef.current === 'GAME_OVER' && restartCooldownRef.current > 0) {
      return;
    }
    setBtnPressed(false);
    engineRef.current?.startGame();
  }, []);

  const handleToggleMute = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      engineRef.current?.toggleMute();
    },
    [],
  );

  const progressPercent = Math.round(hud.progress * 100);

  return (
    <main className="fixed inset-0 h-dvh w-full overflow-hidden bg-white select-none">
      {/* Full-screen Canvas world (no mouse click control on canvas) */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none"
        aria-label="صفحه بازی مرغ پرنده"
      />

      {/* Low-occlusion Top HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between px-4 pt-[max(30px,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={hud.muted ? 'فعال کردن صدا' : 'بی‌صدا کردن'}
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-zinc-900 bg-white text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
        >
          {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        {hud.gameState === 'PLAYING' && (
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="flex items-baseline gap-1.5 rounded-xl bg-white/95 px-3.5 py-1 text-zinc-900"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              <span className="text-3xl font-extrabold leading-none">
                {formatPersianDigits(hud.score)}
              </span>
              <span className="text-sm font-semibold text-zinc-500">
                / {formatPersianDigits(hud.totalGates)}
              </span>
            </div>

            <div
              className="h-1.5 w-28 overflow-hidden rounded-full bg-white/30"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full origin-right rounded-full bg-yellow-400"
                style={{
                  transform: `scaleX(${Math.max(0.02, hud.progress)})`,
                }}
              />
            </div>
          </div>
        )}

        <div
          className="flex h-11 min-w-[44px] items-center justify-end gap-1.5 px-1 text-sm font-bold text-zinc-800"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {hud.bestScore > 0 && (
            <span className="rounded-lg bg-white/95 px-2.5 py-1">
              رکورد {formatPersianDigits(hud.bestScore)}
            </span>
          )}
        </div>
      </div>

      {/* Yellow Circular Button with NO text (mobile touch control) */}
      {(hud.gameState === 'TITLE' || hud.gameState === 'PLAYING') && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(20px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.gameState === 'TITLE' ? 'شروع بازی' : 'بالا'}
            data-pressed={btnPressed ? 'true' : 'false'}
            onPointerDown={handleYellowButtonDown}
            onPointerUp={handleYellowButtonUp}
            onPointerCancel={handleYellowButtonUp}
            onPointerLeave={handleYellowButtonUp}
            className="yellow-action-btn pointer-events-auto touch-manipulation"
          />
        </div>
      )}

      {/* Game Over & Victory Modals */}
      {(hud.gameState === 'GAME_OVER' || hud.gameState === 'VICTORY') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/20 px-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="result-title"
            className="flex w-full max-w-[336px] flex-col items-center rounded-2xl border-[3px] border-zinc-900 bg-white px-6 py-7 text-center shadow-[0_8px_0_#18181b]"
          >
            {hud.gameState === 'VICTORY' && (
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-yellow-400 text-zinc-900">
                <Trophy className="h-6 w-6" strokeWidth={2.5} />
              </div>
            )}

            <h2
              id="result-title"
              className="text-3xl font-extrabold text-zinc-900"
            >
              {hud.gameState === 'VICTORY' ? 'برنده شدی!' : 'به فنا رفتی!'}
            </h2>

            <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-700">
              {hud.gameState === 'VICTORY'
                ? 'دس خوش، خود سازنده بازی نتونست برنده شه'
                : 'شما از بازی حذف نشدید؛ بازی از شما ناامید شد :/'}
            </p>

            <div
              className="mt-6 flex w-full items-center justify-around border-y border-zinc-200 py-4"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              <div className="flex flex-col items-center">
                <span className="text-xs font-semibold text-zinc-500">آبرو</span>
                <span className="mt-1 text-2xl font-extrabold text-zinc-900">
                  {formatPersianDigits(hud.score)}
                </span>
              </div>
              <div className="h-8 w-px bg-zinc-200" aria-hidden="true" />
              <div className="flex flex-col items-center">
                <span className="text-xs font-semibold text-zinc-500">
                  شاهکار های اخیر
                </span>
                <span className="mt-1 text-2xl font-extrabold text-zinc-900">
                  {formatPersianDigits(hud.bestScore)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRestart}
              disabled={hud.gameState === 'GAME_OVER' && restartCooldown > 0}
              className={`mt-6 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-zinc-900 px-5 py-3 text-base font-extrabold text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 ${
                hud.gameState === 'GAME_OVER' && restartCooldown > 0
                  ? 'cursor-not-allowed bg-zinc-200 text-zinc-500 shadow-none'
                  : 'cursor-pointer bg-yellow-400 shadow-[0_4px_0_#18181b] hover:bg-yellow-300 active:translate-y-[3px] active:shadow-[0_1px_0_#18181b]'
              }`}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={2.6} />
              <span>
                {hud.gameState === 'VICTORY'
                  ? 'بازی دوباره'
                  : restartCooldown > 0
                    ? `این دیگه آخرین نبرده (${formatPersianDigits(restartCooldown)})`
                    : 'این دیگه آخرین نبرده'}
              </span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
