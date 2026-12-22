import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RotateCcw, Trophy, Volume2, VolumeX, Pause, Play, Settings,
  ShoppingBag, Coins, X, Lock, Sparkles, Medal
} from 'lucide-react';
import { FlyingChickenEngine } from './game/engine';
import { WORLD } from './game/courseConfig';
import type { GameHudSnapshot } from './game/types';

const INITIAL_HUD: GameHudSnapshot = {
  gameState: 'TITLE', score: 0, bestScore: 0, totalGates: WORLD.totalGates,
  progress: 0, distanceCm: 0, muted: false, isNewBest: false,
};
const COIN_KEY = 'chicken_bird_coins_v2';
const SKIN_KEY = 'chicken_bird_skins_v2';
const SELECTED_KEY = 'chicken_bird_selected_skin_v2';
const SKINS = [
  { id: 'classic', name: 'طلایی کلاسیک', hue: 0, cost: 0, emoji: '🐤' },
  { id: 'rose', name: 'صورتی', hue: 305, cost: 35, emoji: '🐣' },
  { id: 'mint', name: 'نعنایی', hue: 145, cost: 65, emoji: '🐥' },
  { id: 'violet', name: 'بنفش', hue: 245, cost: 100, emoji: '🐔' },
];
const readNumber = (key: string, fallback: number) => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw.trim() === '') return fallback;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
  } catch { return fallback; }
};
const readOwned = () => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SKIN_KEY) || '["classic"]');
    if (!Array.isArray(value)) return ['classic'];
    const validIds = new Set(SKINS.map(skin => skin.id));
    return ['classic', ...new Set(value.filter((id): id is string => typeof id === 'string' && validIds.has(id) && id !== 'classic'))];
  } catch { return ['classic']; }
};
const digits = (value: number) => value.toLocaleString('fa-IR');

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FlyingChickenEngine | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [coins, setCoins] = useState(() => readNumber(COIN_KEY, 0));
  const [owned, setOwned] = useState<string[]>(readOwned);
  const [selected, setSelected] = useState(() => {
    try {
      const saved = localStorage.getItem(SELECTED_KEY) || 'classic';
      const validIds = new Set(SKINS.map(skin => skin.id));
      const savedOwned = readOwned();
      return validIds.has(saved) && savedOwned.includes(saved) ? saved : 'classic';
    } catch { return 'classic'; }
  });
  const [panel, setPanel] = useState<'none' | 'settings' | 'shop'>('none');
  const [btnPressed, setBtnPressed] = useState(false);
  const previousScore = useRef(0);
  const stateRef = useRef<GameHudSnapshot['gameState']>('TITLE');

  const updateHud = useCallback((snapshot: GameHudSnapshot) => {
    stateRef.current = snapshot.gameState;
    if (snapshot.score > previousScore.current) {
      const earned = snapshot.score - previousScore.current;
      setCoins(current => {
        const next = current + earned * 5;
        try { localStorage.setItem(COIN_KEY, String(next)); } catch {}
        return next;
      });
    }
    previousScore.current = snapshot.score;
    setHud(snapshot);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FlyingChickenEngine(canvas, updateHud);
    engineRef.current = engine;
    engine.startLoop();
    const resize = () => engine.resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    const keydown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        engineRef.current?.pause();
        return;
      }
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      const state = stateRef.current;
      if (state === 'TITLE' || state === 'VICTORY') {
        previousScore.current = 0; engineRef.current?.startGame();
      } else if (state === 'GAME_OVER') {
        previousScore.current = 0; engineRef.current?.startGame();
      } else if (state === 'PLAYING') engineRef.current?.flap();
      else if (state === 'PAUSED') engineRef.current?.pause();
    };
    window.addEventListener('keydown', keydown);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.removeEventListener('keydown', keydown);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, [updateHud]);

  useEffect(() => {
    const skin = SKINS.find(item => item.id === selected);
    engineRef.current?.setChickenHue(skin?.hue ?? 0);
    try { localStorage.setItem(SELECTED_KEY, selected); } catch {}
  }, [selected]);

  const start = useCallback(() => {
    previousScore.current = 0;
    setPanel('none');
    engineRef.current?.startGame();
  }, []);
  const restart = useCallback(() => {
    previousScore.current = 0;
    engineRef.current?.startGame();
  }, []);
  const touchDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    setBtnPressed(true);
    if (stateRef.current === 'TITLE') start();
    else if (stateRef.current === 'PLAYING') engineRef.current?.flap();
  }, [start]);
  const touchUp = useCallback(() => setBtnPressed(false), []);
  const buyOrSelect = (skin: typeof SKINS[number]) => {
    if (owned.includes(skin.id)) { setSelected(skin.id); return; }
    if (coins < skin.cost) return;
    const nextCoins = coins - skin.cost;
    const nextOwned = [...owned, skin.id];
    setCoins(nextCoins); setOwned(nextOwned); setSelected(skin.id);
    try {
      localStorage.setItem(COIN_KEY, String(nextCoins));
      localStorage.setItem(SKIN_KEY, JSON.stringify(nextOwned));
    } catch {}
  };
  const progress = Math.round(hud.progress * 100);

  return (
    <main className="game-shell fixed inset-0 h-dvh w-full overflow-hidden select-none" dir="rtl">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label="صفحه بازی مرغ پرنده" />

      <header className="game-topbar pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between px-4 pt-[max(18px,env(safe-area-inset-top))]">
        <button onClick={() => engineRef.current?.toggleMute()} aria-label="تغییر صدا" className="glass-icon pointer-events-auto">
          {hud.muted ? <VolumeX size={19}/> : <Volume2 size={19}/>}
        </button>
        {hud.gameState === 'PLAYING' && (
          <div className="score-pill">
            <span className="score-number">{digits(hud.score)}</span>
            <span className="score-total">/ {digits(hud.totalGates)}</span>
            <div className="progress-track"><div className="progress-fill" style={{width: `${progress}%`}}/></div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="coin-pill"><Coins size={16}/><b>{digits(coins)}</b></div>
          {hud.gameState === 'PLAYING' && (
            <button onClick={() => engineRef.current?.pause()} aria-label="توقف بازی" className="glass-icon pointer-events-auto"><Pause size={19}/></button>
          )}
          {hud.gameState === 'PAUSED' && (
            <button onClick={() => engineRef.current?.pause()} aria-label="ادامه بازی" className="glass-icon pointer-events-auto"><Play size={19}/></button>
          )}
        </div>
      </header>

      {(hud.gameState === 'TITLE' || hud.gameState === 'PLAYING') && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(20px,env(safe-area-inset-bottom))]">
          <button type="button" tabIndex={-1} aria-label="پرش" data-pressed={btnPressed ? 'true' : 'false'}
            onPointerDown={touchDown} onPointerUp={touchUp} onPointerCancel={touchUp} onPointerLeave={touchUp}
            className="jump-button pointer-events-auto"><span>پرش</span></button>
        </div>
      )}

      {hud.gameState === 'TITLE' && (
        <section className="overlay-layer">
          <div className="feature-card title-card">
            <div className="brand-mark">🐤</div>
            <div className="eyebrow"><Sparkles size={14}/> نسخه حرفه‌ای</div>
            <h1>مرغ پرنده</h1>
            <p>از میان مسیر تیغ‌دار عبور کن و رکوردت رو بشکن!</p>
            <div className="title-stats">
              <div><Trophy size={17}/><b>{digits(hud.bestScore)}</b><small>بهترین رکورد</small></div>
              <div><Coins size={17}/><b>{digits(coins)}</b><small>سکه‌های تو</small></div>
            </div>
            <button className="primary-action" onClick={start}><Play size={19} fill="currentColor"/> شروع بازی</button>
            <div className="secondary-actions">
              <button onClick={() => setPanel('shop')}><ShoppingBag size={17}/> فروشگاه</button>
              <button onClick={() => setPanel('settings')}><Settings size={17}/> تنظیمات</button>
            </div>
            <small className="hint-line">برای پرواز، دکمه پرش رو لمس کن</small>
          </div>
        </section>
      )}

      {hud.gameState === 'PAUSED' && (
        <section className="overlay-layer">
          <div className="feature-card compact-card">
            <div className="brand-mark small-mark">⏸️</div>
            <h2>بازی متوقف شد</h2>
            <p>هر وقت آماده‌ای ادامه بده.</p>
            <button className="primary-action" onClick={() => engineRef.current?.pause()}><Play size={18} fill="currentColor"/> ادامه بازی</button>
            <button className="text-action" onClick={restart}><RotateCcw size={16}/> شروع دوباره</button>
          </div>
        </section>
      )}

      {(hud.gameState === 'GAME_OVER' || hud.gameState === 'VICTORY') && (
        <section className="overlay-layer">
          <div className="feature-card compact-card">
            <div className="brand-mark small-mark">{hud.gameState === 'VICTORY' ? '🏆' : '🐥'}</div>
            <div className="eyebrow">{hud.gameState === 'VICTORY' ? 'مرحله تکمیل شد' : 'دوباره تلاش کن'}</div>
            <h2>{hud.gameState === 'VICTORY' ? 'آفرین، برنده شدی!' : 'این بار نشد!'}</h2>
            <p>{hud.isNewBest ? 'یه رکورد تازه ثبت کردی؛ عالی بود!' : 'هر بار یه قدم به رکورد بهتر نزدیک‌تری.'}</p>
            <div className="result-grid">
              <div><b>{digits(hud.score)}</b><small>امتیاز این دور</small></div>
              <div><b>{digits(hud.bestScore)}</b><small>بهترین رکورد</small></div>
              <div><b>+{digits(hud.score * 5)}</b><small>سکه این دور</small></div>
            </div>
            <button className="primary-action" onClick={restart}><RotateCcw size={18}/> بازی دوباره</button>
            <button className="text-action" onClick={() => { setPanel('shop'); }}><ShoppingBag size={16}/> دیدن فروشگاه</button>
          </div>
        </section>
      )}

      {panel !== 'none' && (
        <section className="overlay-layer panel-layer">
          <div className="feature-card panel-card">
            <div className="panel-heading">
              <div><span className="eyebrow">مرغ پرنده</span><h2>{panel === 'shop' ? 'فروشگاه اسکین' : 'تنظیمات'}</h2></div>
              <button className="close-button" onClick={() => setPanel('none')} aria-label="بستن"><X size={20}/></button>
            </div>
            {panel === 'shop' ? <>
              <div className="shop-balance"><Coins size={18}/> موجودی: <b>{digits(coins)} سکه</b></div>
              <div className="skin-grid">
                {SKINS.map(skin => {
                  const isOwned = owned.includes(skin.id);
                  const isSelected = selected === skin.id;
                  return <button key={skin.id} onClick={() => buyOrSelect(skin)} className={`skin-card ${isSelected ? 'skin-selected' : ''}`}>
                    <span className="skin-avatar" style={{filter: `hue-rotate(${skin.hue}deg)`}}>{skin.emoji}</span>
                    <b>{skin.name}</b>
                    <small>{isSelected ? 'انتخاب شده' : isOwned ? 'انتخاب' : <><Coins size={12}/> {digits(skin.cost)}</>}</small>
                    {!isOwned && <Lock className="skin-lock" size={13}/>}
                  </button>;
                })}
              </div>
              <p className="panel-note">با عبور از هر مانع، ۵ سکه دریافت می‌کنی.</p>
            </> : <>
              <div className="setting-row"><div><Volume2 size={19}/><b>صدا</b></div><button className={`toggle ${hud.muted ? '' : 'toggle-on'}`} onClick={() => engineRef.current?.toggleMute()}>{hud.muted ? 'خاموش' : 'روشن'}</button></div>
              <div className="setting-row"><div><Medal size={19}/><b>بهترین رکورد</b></div><strong>{digits(hud.bestScore)}</strong></div>
              <p className="panel-note">کنترل بازی: لمس دکمه پرش یا کلید Space. توقف بازی: کلید P یا دکمه مکث.</p>
            </>}
          </div>
        </section>
      )}
    </main>
  );
}
