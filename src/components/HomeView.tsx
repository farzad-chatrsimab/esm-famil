import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AVATARS,
  BONUS_CATEGORIES,
  DEFAULT_CATEGORIES,
} from '../lib/letters';
import { sfx } from '../lib/sfx';
import type { CategoryDef, LanguageMode, RoomDoc, RoomSettings } from '../types/game';
import { MarqueeBulbStrip } from './ArcadeFX';
import {
  PixelAvatar,
  PixelCategoryIcon,
  PixelPhoneIcon,
  PixelTrophyIcon,
  PixelTvIcon,
} from './PixelAvatar';

interface HomeViewProps {
  user: User | null;
  initialJoinCode: string;
  hostedRooms: RoomDoc[];
  busyAction: string | null;
  onCreateRoom: (settings: RoomSettings) => Promise<void>;
  onJoinRoom: (code: string, name: string, avatarId: string) => Promise<void>;
  onResumeHostedRoom: (code: string) => void;
  onWipeHostedRoom: (code: string) => Promise<void>;
}

const HERO_ACTORS = AVATARS.slice(0, 4);

export const HomeView: React.FC<HomeViewProps> = ({
  user,
  initialJoinCode,
  hostedRooms,
  busyAction,
  onCreateRoom,
  onJoinRoom,
  onResumeHostedRoom,
  onWipeHostedRoom,
}) => {
  // Mobile segmented tab state (desktop > 900px always displays both cards side-by-side)
  const [mobileTab, setMobileTab] = useState<'join' | 'host'>('join');

  // Host configuration state (English A-Z default; Bilingual & Persian letter decks 1 tap away)
  const [languageMode, setLanguageMode] = useState<LanguageMode>('english');
  const [totalRounds, setTotalRounds] = useState<number>(5);
  const [roundDurationSec, setRoundDurationSec] = useState<number>(75);
  const [allowStopButton, setAllowStopButton] = useState<boolean>(true);
  const [selectedCategories, setSelectedCategories] = useState<CategoryDef[]>(DEFAULT_CATEGORIES);
  const [customCategory, setCustomCategory] = useState('');

  // Join controller state
  const [joinCode, setJoinCode] = useState(initialJoinCode.toUpperCase());
  const [playerName, setPlayerName] = useState(() => user?.displayName?.split(' ')[0] || '');
  const [avatarId, setAvatarId] = useState<string>(AVATARS[0].id);
  const [previewHopKey, setPreviewHopKey] = useState(0);

  // Interactive hero mascot speech & jump state (plus automatic arcade attract-mode loop)
  const [activeCheerIdx, setActiveCheerIdx] = useState<number | null>(0);

  const allPresetCategories = [...DEFAULT_CATEGORIES, ...BONUS_CATEGORIES];

  useEffect(() => {
    if (initialJoinCode.length === 4) {
      setJoinCode(initialJoinCode.toUpperCase());
      setMobileTab('join');
    }
  }, [initialJoinCode]);

  useEffect(() => {
    let idx = 0;
    let hideTimer: number | null = window.setTimeout(() => setActiveCheerIdx(null), 1100);
    const interval = window.setInterval(() => {
      idx = (idx + 1) % HERO_ACTORS.length;
      setActiveCheerIdx(idx);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        setActiveCheerIdx((curr) => (curr === idx ? null : curr));
      }, 1150);
    }, 3400);
    return () => {
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      window.clearInterval(interval);
    };
  }, []);

  const triggerActorJump = (idx: number) => {
    sfx.avatarHop(idx);
    setActiveCheerIdx(idx);
    window.setTimeout(() => {
      setActiveCheerIdx((curr) => (curr === idx ? null : curr));
    }, 1050);
  };

  const toggleCategory = (cat: CategoryDef) => {
    const exists = selectedCategories.some((c) => c.id === cat.id);
    if (exists && selectedCategories.length <= 2) return;
    if (!exists && selectedCategories.length >= 12) return;
    sfx.categoryToggle(!exists);
    setSelectedCategories((prev) => {
      if (exists) {
        return prev.filter((c) => c.id !== cat.id);
      }
      return [...prev, cat];
    });
  };

  const addCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const label = customCategory.trim().slice(0, 24);
    if (!label) return;
    if (selectedCategories.length >= 12) return;
    sfx.join();
    const id = `custom-${Date.now().toString(36)}`;
    setSelectedCategories((prev) => [
      ...prev,
      {
        id,
        en: label,
        fa: label, // Kept non-empty for schema validation; UI renders English label only
        icon: 'STAR',
      },
    ]);
    setCustomCategory('');
  };

  const handleHostSubmit = async () => {
    sfx.click();
    await onCreateRoom({
      languageMode,
      categories: selectedCategories,
      totalRounds,
      roundDurationSec,
      allowStopButton,
    });
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sfx.click();
    const cleanedCode = joinCode.trim().toUpperCase();
    const cleanedName = playerName.trim() || user?.displayName?.split(' ')[0] || 'Player';
    await onJoinRoom(cleanedCode, cleanedName, avatarId);
  };

  const isJoinFocused = initialJoinCode.length === 4;

  return (
    <main className="page-shell">
      {/* 8-Bit Animated Arcade Marquee Header */}
      <section className="hero-marquee">
        <MarqueeBulbStrip count={16} mode="normal" />
        <div className="hero-marquee-body">
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div className="hero-kicker">
              INSERT COIN • LIVING ROOM TV + PHONE CONTROLLERS
            </div>
            <h1 className="hero-title">ESM FAMIL</h1>
            <p className="hero-subtitle">
              Host the 8-bit word show on your TV or laptop while everyone joins instantly on their phones.
              Race the clock, slam <strong>STOP!</strong> after 15 seconds, and settle debates in live{' '}
              <strong>Family Court!</strong>
            </p>

            <div className="score-legend">
              <span className="px-badge px-badge-sole">15 PTS • SOLE</span>
              <span className="px-badge px-badge-unique">10 PTS • UNIQUE</span>
              <span className="px-badge px-badge-dup">5 PTS • MATCH</span>
              <span className="px-badge px-badge-zero">0 PTS • OUT</span>
            </div>
          </div>

          {/* Interactive 8-Bit Mascot Stage */}
          <div className="hero-sprite-stage">
            <div className="sprite-stage-row">
              {HERO_ACTORS.map((actor, idx) => {
                const isHopping = activeCheerIdx === idx;
                return (
                  <button
                    key={actor.id}
                    type="button"
                    className={`sprite-actor-btn ${isHopping ? 'hopping' : ''}`}
                    onClick={() => triggerActorJump(idx)}
                    aria-label={`Bounce ${actor.label}`}
                    title={`Click ${actor.label}!`}
                  >
                    {isHopping && <span className="sprite-speech-bubble">{actor.cheer}</span>}
                    <PixelAvatar
                      avatarId={actor.id}
                      size={48}
                      animate={isHopping ? 'celebrate' : 'idle'}
                    />
                  </button>
                );
              })}
            </div>
            <div className="stage-floor-bar" />
            <div className="font-pixel" style={{ fontSize: '0.54rem', color: 'var(--gold)' }}>
              TAP A HERO • READY TO PLAY!
            </div>
          </div>
        </div>
      </section>

      {/* Active hosted rooms bar for quick resume or cleanup */}
      {hostedRooms.length > 0 && (
        <section className="px-card-dark" style={{ padding: '0.95rem 1.1rem', marginBottom: '1.25rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.6rem',
              flexWrap: 'wrap',
              marginBottom: '0.7rem',
            }}
          >
            <div className="font-arcade" style={{ color: 'var(--gold)', fontSize: '0.88rem' }}>
              YOUR ACTIVE TV ROOMS ({hostedRooms.length})
            </div>
            <span style={{ fontSize: '0.8rem', color: '#9fb0cf' }}>
              Wipe finished rooms anytime to keep storage clean.
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            {hostedRooms.map((rm) => (
              <div
                key={rm.roomCode}
                style={{
                  background: '#0e162b',
                  border: '3px solid var(--ink)',
                  padding: '0.6rem 0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div className="font-pixel" style={{ fontSize: '0.88rem', color: 'var(--gold)' }}>
                    {rm.roomCode}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#cbd5e8' }}>
                    {rm.phase} • Round {rm.roundIndex + 1}/{rm.settings.totalRounds}
                  </div>
                </div>
                <button
                  type="button"
                  className="px-btn px-btn-emerald px-btn-sm"
                  onClick={() => {
                    sfx.click();
                    onResumeHostedRoom(rm.roomCode);
                  }}
                >
                  OPEN TV
                </button>
                <button
                  type="button"
                  className="px-btn px-btn-crimson px-btn-sm"
                  disabled={busyAction === `wipe-${rm.roomCode}`}
                  onClick={() => {
                    sfx.click();
                    void onWipeHostedRoom(rm.roomCode);
                  }}
                >
                  {busyAction === `wipe-${rm.roomCode}` ? 'WIPING...' : 'WIPE'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mobile-Only Segmented Switcher (Join vs Host without long scrolling) */}
      <div className="home-mobile-tabs" role="tablist" aria-label="Choose Join or Host">
        <button
          id="tab-mobile-join"
          type="button"
          role="tab"
          aria-selected={mobileTab === 'join'}
          className={`home-mobile-tab ${mobileTab === 'join' ? 'active-join' : ''}`}
          onClick={() => {
            sfx.tabSwitch();
            setMobileTab('join');
          }}
        >
          <PixelPhoneIcon size={20} />
          <span>JOIN GAME</span>
        </button>
        <button
          id="tab-mobile-host"
          type="button"
          role="tab"
          aria-selected={mobileTab === 'host'}
          className={`home-mobile-tab ${mobileTab === 'host' ? 'active-host' : ''}`}
          onClick={() => {
            sfx.tabSwitch();
            setMobileTab('host');
          }}
        >
          <PixelTvIcon size={20} />
          <span>HOST ROOM</span>
        </button>
      </div>

      {/* Primary Two-Column Action Grid (side-by-side on desktop, tabbed on mobile) */}
      <div className="home-grid">
        {/* JOIN ON PHONE CARD */}
        <section
          className={`px-card px-card-interactive form-card-pad ${
            mobileTab !== 'join' ? 'home-card-hidden-mobile' : ''
          }`}
          style={{
            order: isJoinFocused ? -1 : 1,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '0.75rem' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <PixelPhoneIcon size={20} />
                <span className="px-badge px-badge-unique">PHONE CONTROLLER</span>
              </div>
              <h2 className="font-arcade" style={{ margin: '0.5rem 0 0.2rem', fontSize: '1.28rem' }}>
                JOIN A GAME
              </h2>
              <div className="font-body" style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
                Enter the 4-letter code shown on the TV
              </div>
            </div>
            <div key={previewHopKey} className="stamp-pop" style={{ flexShrink: 0 }}>
              <PixelAvatar avatarId={avatarId} size={58} animate="bounce" />
            </div>
          </div>

          <form onSubmit={handleJoinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label
                  htmlFor="join-room-code"
                  className="font-arcade"
                  style={{ fontSize: '0.8rem' }}
                >
                  ROOM CODE
                </label>
                <span className="font-arcade" style={{ fontSize: '0.7rem', color: joinCode.length === 4 ? 'var(--emerald-dark)' : 'var(--ink-muted)' }}>
                  {joinCode.length === 4 ? 'CODE READY!' : `${joinCode.length}/4 CHARS`}
                </span>
              </div>
              <input
                id="join-room-code"
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                maxLength={4}
                required
                placeholder="ABCD"
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 4))
                }
                className="px-input px-input-code"
                autoComplete="off"
              />
            </div>

            <div>
              <label
                htmlFor="join-player-name"
                className="font-arcade"
                style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.4rem' }}
              >
                YOUR NICKNAME
              </label>
              <input
                id="join-player-name"
                type="text"
                maxLength={24}
                required
                dir="auto"
                placeholder="e.g. Alex, Sara, Farzad"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="px-input"
              />
            </div>

            <div>
              <div className="font-arcade" style={{ fontSize: '0.8rem', marginBottom: '0.45rem' }}>
                PICK YOUR 8-BIT AVATAR
              </div>
              <div className="avatar-grid">
                {AVATARS.map((av, idx) => {
                  const selected = avatarId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      className={`avatar-tile ${selected ? 'selected' : ''}`}
                      onClick={() => {
                        sfx.avatarHop(idx);
                        setAvatarId(av.id);
                        setPreviewHopKey((k) => k + 1);
                      }}
                    >
                      <PixelAvatar avatarId={av.id} size={38} animate={selected ? 'bounce' : 'none'} />
                      <span>{av.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              id="btn-join-game"
              type="submit"
              className={`px-btn px-btn-emerald px-btn-lg ${joinCode.length === 4 ? 'px-btn-pulse' : ''}`}
              disabled={joinCode.length !== 4 || busyAction !== null}
              style={{ width: '100%', marginTop: '0.2rem' }}
            >
              {busyAction === 'join' ? 'CONNECTING TO ROOM...' : 'JOIN PARTY ROOM'}
            </button>
          </form>
        </section>

        {/* HOST ON TV CARD */}
        <section
          className={`px-card px-card-interactive form-card-pad ${
            mobileTab !== 'host' ? 'home-card-hidden-mobile' : ''
          }`}
          style={{ order: isJoinFocused ? 1 : -1 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', gap: '0.75rem' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <PixelTvIcon size={20} />
                <span className="px-badge px-badge-sole">TV / LAPTOP HOST</span>
              </div>
              <h2 className="font-arcade" style={{ margin: '0.5rem 0 0.2rem', fontSize: '1.28rem' }}>
                HOST NEW SHOW
              </h2>
              <div className="font-body" style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
                Pick letter deck, timer &amp; categories
              </div>
            </div>
            <div className="bob-8bit" style={{ flexShrink: 0 }}>
              <PixelTrophyIcon size={44} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
            {/* Letter Deck Mode */}
            <div>
              <div className="font-arcade" style={{ fontSize: '0.8rem', marginBottom: '0.45rem' }}>
                LETTER DECK
              </div>
              <div className="letter-deck-grid">
                {(
                  [
                    { id: 'english', title: 'ENGLISH', sub: 'A – Z' },
                    { id: 'mixed', title: 'BILINGUAL', sub: 'A–Z + FA' },
                    { id: 'farsi', title: 'PERSIAN', sub: 'Alef – Ye' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`px-btn px-btn-sm ${languageMode === opt.id ? 'px-btn-cobalt' : ''}`}
                    style={{ flexDirection: 'column', padding: '0.58rem 0.35rem', gap: '0.18rem' }}
                    onClick={() => {
                      sfx.click();
                      setLanguageMode(opt.id);
                    }}
                  >
                    <span>{opt.title}</span>
                    <span className="font-body" style={{ fontSize: '0.7rem', fontWeight: 700, opacity: 0.9 }}>
                      {opt.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Rounds & Timer */}
            <div className="rounds-timer-grid">
              <div>
                <div className="font-arcade" style={{ fontSize: '0.78rem', marginBottom: '0.4rem' }}>
                  ROUNDS
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {[3, 5, 8].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`px-btn px-btn-sm ${totalRounds === r ? 'px-btn-gold' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        sfx.click();
                        setTotalRounds(r);
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-arcade" style={{ fontSize: '0.78rem', marginBottom: '0.4rem' }}>
                  ROUND TIMER
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {[60, 75, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={`px-btn px-btn-sm ${roundDurationSec === sec ? 'px-btn-gold' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => {
                        sfx.click();
                        setRoundDurationSec(sec);
                      }}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* STOP Button Toggle */}
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                padding: '0.68rem 0.82rem',
                background: 'var(--paper-warm)',
                border: '3px solid var(--ink)',
                cursor: 'pointer',
              }}
            >
              <div>
                <div className="font-arcade" style={{ fontSize: '0.78rem' }}>
                  GIANT &ldquo;STOP!&rdquo; BUZZER
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
                  Unlocks after 15s for any player — starts a 5s final countdown
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowStopButton}
                onChange={(e) => {
                  sfx.click();
                  setAllowStopButton(e.target.checked);
                }}
                style={{ width: 22, height: 22, accentColor: '#e63946', cursor: 'pointer', flexShrink: 0 }}
              />
            </label>

            {/* Category Picker with Pixel Icons */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.5rem',
                }}
              >
                <span className="font-arcade" style={{ fontSize: '0.8rem' }}>
                  CATEGORIES ({selectedCategories.length}/12)
                </span>
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--cobalt)',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    textDecoration: 'underline',
                  }}
                  onClick={() => {
                    sfx.click();
                    setSelectedCategories(DEFAULT_CATEGORIES);
                  }}
                >
                  Reset Classics
                </button>
              </div>
              <div className="chip-grid">
                {allPresetCategories.map((cat) => {
                  const isOn = selectedCategories.some((c) => c.id === cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`px-chip ${isOn ? 'active' : ''}`}
                      onClick={() => toggleCategory(cat)}
                    >
                      <PixelCategoryIcon icon={cat.icon} size={15} />
                      <span>{cat.en}</span>
                    </button>
                  );
                })}
                {selectedCategories
                  .filter((c) => !allPresetCategories.some((p) => p.id === c.id))
                  .map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className="px-chip active"
                      onClick={() => toggleCategory(cat)}
                      title="Click to remove custom category"
                    >
                      <PixelCategoryIcon icon={cat.icon} size={15} />
                      <span>{cat.en}</span>
                      <span>×</span>
                    </button>
                  ))}
              </div>

              {/* Add custom category inline */}
              <form onSubmit={addCustomCategory} className="custom-cat-form">
                <input
                  type="text"
                  maxLength={24}
                  dir="auto"
                  placeholder="Custom category (e.g. Superhero)"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="px-input"
                  style={{ flex: '1 1 auto', minWidth: 0, padding: '0.5rem 0.68rem', fontSize: '0.9rem' }}
                />
                <button
                  type="submit"
                  className="px-btn px-btn-sm"
                  disabled={!customCategory.trim() || selectedCategories.length >= 12}
                  style={{ flexShrink: 0 }}
                >
                  + ADD
                </button>
              </form>
            </div>

            <button
              id="btn-host-game"
              type="button"
              className="px-btn px-btn-gold px-btn-lg"
              disabled={busyAction !== null || selectedCategories.length < 2}
              onClick={handleHostSubmit}
              style={{ width: '100%' }}
            >
              {busyAction === 'create' ? 'BOOTING ARCADE CABINET...' : 'CREATE TV ROOM'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};
