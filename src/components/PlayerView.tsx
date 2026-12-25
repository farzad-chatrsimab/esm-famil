import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AVATARS } from '../lib/letters';
import {
  castChallengeVote,
  fetchOwnAnswerSheet,
  raiseChallenge,
  removePlayerFromRoom,
  saveAnswerSheet,
  subscribeChallengeVotes,
  subscribePlayers,
  subscribeRoom,
  subscribeRoundAnswers,
  subscribeRoundChallenges,
  updatePlayerProfile,
} from '../lib/roomService';
import { evaluateCategory, matchesRoundLetter } from '../lib/scoring';
import { sfx } from '../lib/sfx';
import type {
  AnswerSheetDoc,
  ChallengeDoc,
  PlayerDoc,
  RoomDoc,
  VoteDoc,
} from '../types/game';
import {
  AnimatedCounter,
  AnimatedGavel,
  MarqueeBulbStrip,
  PixelConfettiBurst,
} from './ArcadeFX';
import {
  PixelAvatar,
  PixelCategoryIcon,
  PixelSirenIcon,
  PixelTrophyIcon,
} from './PixelAvatar';

interface PlayerViewProps {
  roomCode: string;
  user: User;
  onExitHome: () => void;
  onError: (msg: string) => void;
}

export const PlayerView: React.FC<PlayerViewProps> = ({
  roomCode,
  user,
  onExitHome,
  onError,
}) => {
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [players, setPlayers] = useState<PlayerDoc[]>([]);
  const [answersByUid, setAnswersByUid] = useState<Record<string, AnswerSheetDoc>>({});
  const [challenges, setChallenges] = useState<ChallengeDoc[]>([]);
  const [votes, setVotes] = useState<VoteDoc[]>([]);
  const [draftEntries, setDraftEntries] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [linkPickUid, setLinkPickUid] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState(AVATARS[0].id);
  const [lobbyCheering, setLobbyCheering] = useState(false);
  const [stopShakeKey, setStopShakeKey] = useState(0);
  const [flashedCatId, setFlashedCatId] = useState<string | null>(null);
  const [sheetCompleteConfettiKey, setSheetCompleteConfettiKey] = useState(0);

  const [stopUnlockLocalMs, setStopUnlockLocalMs] = useState<number>(0);

  const saveDebounceRef = useRef<number | null>(null);
  const lastRoundSyncedRef = useRef<number>(-1);
  const prevPhaseRef = useRef<string | null>(null);
  const stopRoundTrackedRef = useRef<number>(-1);
  const prevValidCatsRef = useRef<Set<string>>(new Set());
  const fullSheetCelebratedRef = useRef<boolean>(false);
  const stopArmedSoundedRef = useRef<boolean>(false);
  const draftRef = useRef<Record<string, string>>({});
  draftRef.current = draftEntries;

  // Subscribe to room & players
  useEffect(() => {
    setLoading(true);
    const unsubRoom = subscribeRoom(
      roomCode,
      (docData) => {
        setRoom(docData);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        onError(err instanceof Error ? err.message : 'Lost connection to room.');
      }
    );

    const unsubPlayers = subscribePlayers(roomCode, setPlayers, (err) =>
      onError(err instanceof Error ? err.message : 'Failed to sync players.')
    );

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [roomCode, onError]);

  const roundIndex = room?.roundIndex ?? 0;
  const canReadAllAnswers =
    room?.phase === 'REVIEW' || room?.phase === 'SCOREBOARD' || room?.phase === 'PODIUM';

  // Subscribe to all players' answers only during review/scoreboard/podium (anti-peek rule)
  useEffect(() => {
    if (!room || !canReadAllAnswers) {
      setAnswersByUid({});
      return;
    }
    return subscribeRoundAnswers(roomCode, roundIndex, setAnswersByUid, (err) => {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('permission') && !msg.includes('PERMISSION_DENIED')) {
        onError(msg || 'Failed to sync answers.');
      }
    });
  }, [roomCode, roundIndex, canReadAllAnswers, Boolean(room), onError]);

  // Subscribe to round challenges during review
  useEffect(() => {
    if (!room || room.phase !== 'REVIEW') {
      setChallenges([]);
      return;
    }
    return subscribeRoundChallenges(roomCode, roundIndex, setChallenges, (err) =>
      onError(err instanceof Error ? err.message : 'Failed to sync courtroom.')
    );
  }, [roomCode, roundIndex, room?.phase, onError]);

  const activeChallengeId = room?.review?.activeChallengeId ?? null;
  useEffect(() => {
    if (!activeChallengeId) {
      setVotes([]);
      return;
    }
    return subscribeChallengeVotes(roomCode, activeChallengeId, setVotes, (err) =>
      onError(err instanceof Error ? err.message : 'Failed to sync votes.')
    );
  }, [roomCode, activeChallengeId, onError]);

  // Reset / restore own draft sheet whenever a new round starts
  useEffect(() => {
    if (!room) return;
    if (lastRoundSyncedRef.current !== room.roundIndex) {
      lastRoundSyncedRef.current = room.roundIndex;
      prevValidCatsRef.current = new Set();
      fullSheetCelebratedRef.current = false;
      stopArmedSoundedRef.current = false;
      setDraftEntries({});
      setSavedNotice('');
      setLinkPickUid(null);
      setSheetCompleteConfettiKey(0);
      void fetchOwnAnswerSheet(roomCode, room.roundIndex, user.uid)
        .then((sheet) => {
          if (sheet?.entries) {
            setDraftEntries(sheet.entries);
          }
        })
        .catch(() => {});
    }
  }, [room?.roundIndex, roomCode, user.uid]);

  // Track skew-safe 15-second STOP unlock window when entering PLAYING
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'PLAYING') {
      const isLiveTransition = prevPhaseRef.current === 'SPINNING';
      if (isLiveTransition) {
        stopRoundTrackedRef.current = room.roundIndex;
        stopArmedSoundedRef.current = false;
        setStopUnlockLocalMs(Date.now() + 15_250);
      } else if (stopRoundTrackedRef.current !== room.roundIndex) {
        stopRoundTrackedRef.current = room.roundIndex;
        stopArmedSoundedRef.current = false;
        const startMs = room.roundServerStartedAt
          ? room.roundServerStartedAt.toMillis()
          : room.roundStartedAt || Date.now();
        setStopUnlockLocalMs(startMs + 15_250);
      }
    } else {
      stopRoundTrackedRef.current = -1;
      setStopUnlockLocalMs(0);
    }
    prevPhaseRef.current = room.phase;
  }, [room?.phase, room?.roundIndex, room?.roundServerStartedAt, room?.roundStartedAt]);

  // Flush final draft answers when STOP_COUNTDOWN starts; clear pending debounce once REVIEW locks answers
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'STOP_COUNTDOWN') {
      sfx.stopSiren();
      setStopShakeKey((k) => k + 1);
      void saveAnswerSheet(roomCode, room.roundIndex, user.uid, draftRef.current, false).catch(
        () => {}
      );
    } else if (room.phase === 'REVIEW') {
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
    }
  }, [room?.phase, room?.roundIndex, roomCode, user.uid]);

  // Timer tick on mobile
  useEffect(() => {
    const timed =
      room?.phase === 'PLAYING' ||
      room?.phase === 'STOP_COUNTDOWN' ||
      Boolean(activeChallengeId);
    if (!timed) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [room?.phase, activeChallengeId]);

  const myPlayer = useMemo(
    () => players.find((p) => p.ownerId === user.uid) ?? null,
    [players, user.uid]
  );

  // Clear stale stop flags when a new round/match spins up
  useEffect(() => {
    if (!room || !myPlayer) return;
    if (
      room.phase === 'SPINNING' &&
      (myPlayer.stopPressedRound !== -1 || myPlayer.stopPressedRoundStartedAt !== null)
    ) {
      void updatePlayerProfile(roomCode, user.uid, {
        stopPressedRound: -1,
        stopPressedRoundStartedAt: null,
      }).catch(() => {});
    }
  }, [room?.phase, myPlayer?.stopPressedRound, myPlayer?.stopPressedRoundStartedAt, roomCode, user.uid]);

  const activeChallenge = useMemo(
    () => challenges.find((c) => c.id === activeChallengeId) ?? null,
    [challenges, activeChallengeId]
  );

  const myVote = useMemo(
    () => votes.find((v) => v.ownerId === user.uid) ?? null,
    [votes, user.uid]
  );

  const currentCategory = room?.settings.categories[room.review?.categoryIndex ?? 0] ?? null;

  const currentEvaluation = useMemo(() => {
    if (!room || !currentCategory) return null;
    return evaluateCategory(
      players,
      answersByUid,
      currentCategory.id,
      room.currentLetter,
      room.review
    );
  }, [room, players, answersByUid, currentCategory]);

  // Play crisp audio cue when 15s STOP! buzzer arms on phone
  const stopWaitMs = stopUnlockLocalMs > 0 ? Math.max(0, stopUnlockLocalMs - nowMs) : 15_250;
  const stopWaitSec = Math.ceil(stopWaitMs / 1000);
  const canPressStop = room?.phase === 'PLAYING' && stopWaitSec === 0;

  useEffect(() => {
    if (canPressStop && room?.settings.allowStopButton && !stopArmedSoundedRef.current) {
      stopArmedSoundedRef.current = true;
      sfx.stopArmed();
    }
  }, [canPressStop, room?.settings.allowStopButton]);

  const handleEntryChange = (categoryId: string, value: string) => {
    if (!room || (room.phase !== 'PLAYING' && room.phase !== 'STOP_COUNTDOWN')) return;
    const next = { ...draftEntries, [categoryId]: value };
    setDraftEntries(next);
    setSavedNotice('Saving...');

    // Live audio + visual pop when a field becomes valid for the first time
    const trimmed = value.trim();
    const isNowValid = trimmed.length > 0 && matchesRoundLetter(trimmed, room.currentLetter);
    const wasValid = prevValidCatsRef.current.has(categoryId);
    if (isNowValid && !wasValid) {
      prevValidCatsRef.current.add(categoryId);
      setFlashedCatId(categoryId);
      window.setTimeout(() => {
        setFlashedCatId((curr) => (curr === categoryId ? null : curr));
      }, 360);

      const allValidCount = room.settings.categories.filter((c) => {
        const txt = (next[c.id] || '').trim();
        return txt.length > 0 && matchesRoundLetter(txt, room.currentLetter);
      }).length;

      if (allValidCount === room.settings.categories.length && !fullSheetCelebratedRef.current) {
        fullSheetCelebratedRef.current = true;
        sfx.sheetComplete();
        setSheetCompleteConfettiKey((k) => k + 1);
      } else {
        sfx.fieldValid();
      }
    } else if (!isNowValid && wasValid) {
      prevValidCatsRef.current.delete(categoryId);
    }

    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
    }
    const targetRound = room.roundIndex;
    saveDebounceRef.current = window.setTimeout(() => {
      void saveAnswerSheet(roomCode, targetRound, user.uid, next, false)
        .then(() => setSavedNotice('Saved'))
        .catch(() => setSavedNotice('Locked'));
    }, 220);
  };

  const jumpToCategory = (categoryId: string) => {
    sfx.click();
    const el = document.getElementById(`cat-input-${categoryId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  };

  const handleSaveSheetNow = async () => {
    if (!room || (room.phase !== 'PLAYING' && room.phase !== 'STOP_COUNTDOWN')) return;
    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
    }
    sfx.click();
    await saveAnswerSheet(roomCode, room.roundIndex, user.uid, draftEntries, true);
    setSavedNotice('Locked & Saved!');
  };

  const handlePressStop = async () => {
    if (!room || room.phase !== 'PLAYING' || !room.roundServerStartedAt) return;
    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
    }
    try {
      await saveAnswerSheet(roomCode, room.roundIndex, user.uid, draftEntries, true).catch(() => {});
      await updatePlayerProfile(roomCode, user.uid, {
        stopPressedRound: room.roundIndex,
        stopPressedRoundStartedAt: room.roundServerStartedAt,
      });
      sfx.stopSiren();
    } catch {
      onError('Hold on 1 more second — STOP! unlocks 15 seconds after the round starts.');
    }
  };

  const handleObjection = async (targetUid: string, targetWord: string) => {
    if (!room || !currentCategory || room.phase !== 'REVIEW') return;
    sfx.gavel();
    try {
      await raiseChallenge(roomCode, user, myPlayer?.name || 'Player', {
        roundIndex: room.roundIndex,
        categoryId: currentCategory.id,
        targetUid,
        targetWord,
        kind: 'objection',
      });
    } catch {
      onError('You already raised an objection on this word, or Family Court is busy.');
    }
  };

  const handleSameWordTap = async (targetUid: string, targetWord: string) => {
    if (!room || !currentCategory || room.phase !== 'REVIEW') return;
    if (!linkPickUid) {
      sfx.click();
      setLinkPickUid(targetUid);
      return;
    }
    if (linkPickUid === targetUid) {
      setLinkPickUid(null);
      return;
    }
    sfx.gavel();
    const firstWord = answersByUid[linkPickUid]?.entries?.[currentCategory.id] || targetWord;
    const chosenFirstUid = linkPickUid;
    setLinkPickUid(null);
    try {
      await raiseChallenge(roomCode, user, myPlayer?.name || 'Player', {
        roundIndex: room.roundIndex,
        categoryId: currentCategory.id,
        targetUid: chosenFirstUid,
        targetWord: firstWord,
        kind: 'same_word',
        linkWithUid: targetUid,
      });
    } catch {
      onError('You already proposed this Same-Word link, or Family Court is busy.');
    }
  };

  const handleCastVote = async (decision: 'accept' | 'reject') => {
    if (!activeChallenge || myVote) return;
    sfx.voteBlip(decision === 'accept');
    try {
      await castChallengeVote(roomCode, user, activeChallenge.id, decision);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to submit vote.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    sfx.join();
    await updatePlayerProfile(roomCode, user.uid, {
      name: editName.trim().slice(0, 24) || myPlayer?.name || 'Player',
      avatarId: editAvatar,
    });
    setEditingProfile(false);
  };

  const handleLeaveRoom = async () => {
    sfx.click();
    try {
      await removePlayerFromRoom(roomCode, user.uid);
    } catch {
      // Room may already be deleted
    }
    onExitHome();
  };

  if (loading) {
    return (
      <main className="page-shell-mobile">
        <div className="px-card-dark" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="font-pixel bob-8bit" style={{ color: 'var(--gold)', fontSize: '0.85rem' }}>
            SYNCING CONTROLLER...
          </div>
        </div>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="page-shell-mobile">
        <div className="px-card" style={{ padding: '1.75rem', textAlign: 'center' }}>
          <h2 className="font-arcade" style={{ marginTop: 0 }}>
            GAME ENDED &amp; WIPED
          </h2>
          <p className="font-body">The host closed this room and cleared its data. Thanks for playing!</p>
          <button type="button" className="px-btn px-btn-gold" onClick={onExitHome}>
            RETURN TO HOME
          </button>
        </div>
      </main>
    );
  }

  const secondsLeft = Math.max(0, Math.ceil((room.roundEndsAt - nowMs) / 1000));
  const stopChargePct = Math.min(100, Math.max(0, Math.round(((15_250 - stopWaitMs) / 15_250) * 100)));
  const filledCount = room.settings.categories.filter(
    (c) => (draftEntries[c.id] || '').trim().length > 0
  ).length;
  const allFilled = filledCount === room.settings.categories.length && room.settings.categories.length > 0;
  const myTotalScore = room.scores[user.uid] ?? 0;
  const rankedPlayers = [...players].sort(
    (a, b) => (room.scores[b.ownerId] ?? 0) - (room.scores[a.ownerId] ?? 0)
  );
  const myRank = rankedPlayers.findIndex((p) => p.ownerId === user.uid) + 1;
  const myAvatarMeta = AVATARS.find((a) => a.id === myPlayer?.avatarId) ?? AVATARS[0];

  const triggerLobbyCheer = () => {
    const idx = AVATARS.findIndex((a) => a.id === myAvatarMeta.id);
    sfx.avatarHop(idx >= 0 ? idx : 0);
    setLobbyCheering(true);
    window.setTimeout(() => setLobbyCheering(false), 900);
  };

  return (
    <main
      key={stopShakeKey > 0 ? `ctrl-${stopShakeKey}` : 'ctrl-base'}
      className={`page-shell-mobile ${stopShakeKey > 0 ? 'stage-shake' : ''}`}
      style={{ position: 'relative' }}
    >
      {/* Player Mini Header */}
      <div
        className="px-card-dark"
        style={{
          padding: '0.68rem 0.85rem',
          marginBottom: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
          <PixelAvatar avatarId={myPlayer?.avatarId || AVATARS[0].id} size={40} animate="idle" />
          <div style={{ minWidth: 0 }}>
            <div
              className="font-body"
              dir="auto"
              style={{
                fontWeight: 800,
                fontSize: '0.98rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {myPlayer?.name || 'Player'}
            </div>
            <div className="font-arcade" style={{ fontSize: '0.68rem', color: 'var(--gold)' }}>
              ROOM {room.roomCode} • <AnimatedCounter value={myTotalScore} suffix=" PTS" />
            </div>
          </div>
        </div>
        <button type="button" className="px-btn px-btn-dark px-btn-sm" onClick={handleLeaveRoom}>
          LEAVE
        </button>
      </div>

      {/* LOBBY */}
      {room.phase === 'LOBBY' && (
        <section className="px-card" style={{ padding: '1.25rem', textAlign: 'center' }}>
          <span className="px-badge px-badge-unique stamp-pop">YOU ARE IN!</span>
          <h1 className="font-arcade" style={{ fontSize: '1.24rem', margin: '0.7rem 0 0.35rem' }}>
            LOOK AT THE TV SCREEN!
          </h1>
          <p className="font-body" style={{ color: 'var(--ink-muted)', marginTop: 0 }}>
            Waiting for <strong>{room.hostName}</strong> to start Round 1.
          </p>

          {/* Interactive Tap-to-Cheer Avatar Pedestal */}
          <div style={{ margin: '1.35rem 0 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              className={`sprite-actor-btn ${lobbyCheering ? 'hopping' : ''}`}
              onClick={triggerLobbyCheer}
              aria-label="Cheer with your avatar"
            >
              {lobbyCheering && <span className="sprite-speech-bubble">{myAvatarMeta.cheer}</span>}
              <PixelAvatar
                avatarId={myPlayer?.avatarId || AVATARS[0].id}
                size={76}
                animate={lobbyCheering ? 'celebrate' : 'bounce'}
              />
            </button>
            <span className="font-arcade" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
              TAP AVATAR TO CHEER!
            </span>
          </div>

          {!editingProfile ? (
            <button
              type="button"
              className="px-btn px-btn-sm"
              onClick={() => {
                sfx.click();
                setEditName(myPlayer?.name || '');
                setEditAvatar(myPlayer?.avatarId || AVATARS[0].id);
                setEditingProfile(true);
              }}
            >
              EDIT NAME / AVATAR
            </button>
          ) : (
            <form
              onSubmit={handleSaveProfile}
              style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}
            >
              <input
                type="text"
                maxLength={24}
                dir="auto"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="px-input"
              />
              <div className="avatar-grid">
                {AVATARS.map((av, idx) => (
                  <button
                    key={av.id}
                    type="button"
                    className={`avatar-tile ${editAvatar === av.id ? 'selected' : ''}`}
                    onClick={() => {
                      sfx.avatarHop(idx);
                      setEditAvatar(av.id);
                    }}
                  >
                    <PixelAvatar avatarId={av.id} size={36} animate={editAvatar === av.id ? 'bounce' : 'none'} />
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="px-btn px-btn-emerald px-btn-sm" style={{ flex: 1 }}>
                  SAVE
                </button>
                <button
                  type="button"
                  className="px-btn px-btn-sm"
                  onClick={() => setEditingProfile(false)}
                >
                  CANCEL
                </button>
              </div>
            </form>
          )}

          <div style={{ marginTop: '1.35rem', borderTop: '3px solid var(--paper-line)', paddingTop: '0.9rem' }}>
            <div className="font-arcade" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: '0.6rem' }}>
              SQUAD ({players.length})
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {players.map((p) => (
                <span key={p.ownerId} className="px-badge" style={{ background: 'var(--paper-warm)', color: 'var(--ink)' }}>
                  <PixelAvatar avatarId={p.avatarId} size={18} animate="none" />
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SPINNING */}
      {room.phase === 'SPINNING' && (
        <section className="px-card-gold" style={{ overflow: 'hidden', textAlign: 'center' }}>
          <MarqueeBulbStrip count={12} mode="fast" />
          <div style={{ padding: '2rem 1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
            <PixelAvatar avatarId={myPlayer?.avatarId || AVATARS[0].id} size={68} animate="celebrate" />
            <div className="font-pixel" style={{ fontSize: '0.98rem' }}>
              SPINNING LETTER...
            </div>
            <div className="font-body" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
              Eyes on the TV! Get your keyboard ready for Round {room.roundIndex + 1}!
            </div>
          </div>
        </section>
      )}

      {/* PLAYING & STOP_COUNTDOWN */}
      {(room.phase === 'PLAYING' || room.phase === 'STOP_COUNTDOWN') && (
        <>
          {sheetCompleteConfettiKey > 0 && (
            <PixelConfettiBurst triggerKey={sheetCompleteConfettiKey} count={24} />
          )}

          {room.phase === 'STOP_COUNTDOWN' && (
            <div className="stop-alarm-banner" style={{ marginBottom: '0.85rem' }}>
              <MarqueeBulbStrip count={12} mode="alarm" />
              <div className="stop-alarm-body" style={{ padding: '0.75rem 0.9rem' }}>
                <PixelSirenIcon size={26} />
                <div>
                  <div className="font-pixel" style={{ fontSize: '0.84rem' }}>
                    STOP! — {room.stoppedByName} HIT BUZZER!
                  </div>
                  <div className="font-arcade" style={{ fontSize: '0.92rem', marginTop: '0.2rem' }}>
                    HURRY! {secondsLeft}s LEFT!
                  </div>
                </div>
                <PixelSirenIcon size={26} />
              </div>
            </div>
          )}

          <div className="controller-sticky-top">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div>
                <div className="font-arcade" style={{ fontSize: '0.68rem' }}>
                  ROUND {room.roundIndex + 1} LETTER
                </div>
                <div className="font-pixel" style={{ fontSize: '1.5rem', lineHeight: 1.2, marginTop: '2px' }}>
                  {room.currentLetter?.display}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div
                  className="font-pixel"
                  style={{
                    fontSize: '1.2rem',
                    color: secondsLeft <= 10 ? 'var(--crimson)' : 'var(--ink)',
                  }}
                >
                  {secondsLeft}s
                </div>
                <div className="font-arcade" style={{ fontSize: '0.68rem' }}>
                  {allFilled ? 'ALL FILLED!' : `${filledCount}/${room.settings.categories.length}`} •{' '}
                  {savedNotice || 'Ready'}
                </div>
              </div>
            </div>

            {/* Interactive Category Jump Bar — tap any icon to jump straight to that blank! */}
            <div className="phone-cat-jump-row" aria-label="Jump to category">
              {room.settings.categories.map((cat) => {
                const val = (draftEntries[cat.id] || '').trim();
                const hasText = val.length > 0;
                const letterOk = hasText && matchesRoundLetter(val, room.currentLetter);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`phone-cat-jump-btn ${
                      hasText ? (letterOk ? 'jump-ok' : 'jump-warn') : ''
                    }`}
                    onClick={() => jumpToCategory(cat.id)}
                    title={`Jump to ${cat.en}`}
                  >
                    <PixelCategoryIcon icon={cat.icon} size={12} />
                    <span>{cat.en.slice(0, 7)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {room.settings.categories.map((cat) => {
              const val = draftEntries[cat.id] || '';
              const hasText = val.trim().length > 0;
              const letterOk = !hasText || matchesRoundLetter(val, room.currentLetter);
              const isFlashing = flashedCatId === cat.id;

              return (
                <div
                  key={cat.id}
                  className={`px-card ${
                    hasText ? (letterOk ? 'answer-card-valid' : 'answer-card-warn') : ''
                  } ${isFlashing ? 'answer-card-flash' : ''}`}
                  style={{ padding: '0.8rem 0.9rem' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.45rem',
                      gap: '0.5rem',
                    }}
                  >
                    <label
                      htmlFor={`cat-input-${cat.id}`}
                      style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', fontWeight: 800 }}
                    >
                      <PixelCategoryIcon icon={cat.icon} size={18} />
                      <span className="font-arcade" style={{ fontSize: '0.88rem' }}>
                        {cat.en}
                      </span>
                    </label>

                    {hasText && (
                      <span className={`px-badge stamp-pop ${letterOk ? 'px-badge-unique' : 'px-badge-rejected'}`}>
                        {letterOk ? 'OK' : 'LETTER?'}
                      </span>
                    )}
                  </div>

                  <input
                    id={`cat-input-${cat.id}`}
                    type="text"
                    maxLength={80}
                    dir="auto"
                    autoComplete="off"
                    placeholder={`Starts with ${room.currentLetter?.display || ''}...`}
                    value={val}
                    onChange={(e) => handleEntryChange(cat.id, e.target.value)}
                    className="px-input"
                  />
                </div>
              );
            })}
          </div>

          {/* Sticky Bottom STOP! Dock with animated 15s charge gauge */}
          <div className="controller-stop-dock">
            <div className="controller-stop-dock-inner">
              <button
                type="button"
                className="px-btn px-btn-emerald"
                style={{ flex: 1 }}
                onClick={() => void handleSaveSheetNow()}
              >
                SAVE
              </button>

              {room.settings.allowStopButton && room.phase === 'PLAYING' && (
                <button
                  id="btn-stop-buzzer"
                  type="button"
                  className={`px-btn ${
                    canPressStop ? 'px-btn-crimson stop-armed-btn' : 'stop-charge-btn'
                  }`}
                  style={{ flex: 2 }}
                  disabled={!canPressStop}
                  onClick={() => void handlePressStop()}
                >
                  {!canPressStop && (
                    <span
                      className="stop-charge-fill"
                      style={{ width: `${stopChargePct}%` }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="stop-charge-label">
                    {canPressStop
                      ? allFilled
                        ? 'ALL DONE — SLAM STOP!'
                        : 'SLAM STOP!'
                      : `ARMING STOP... ${stopWaitSec}s`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* REVIEW ON PHONE: OBJECTION & SAME-WORD + COURTROOM BALLOT */}
      {room.phase === 'REVIEW' && currentCategory && currentEvaluation && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* If Family Court is open, show giant voting ballot first! */}
          {activeChallenge ? (
            <div className="px-card" style={{ overflow: 'hidden' }}>
              <MarqueeBulbStrip count={10} mode="alarm" />
              <div className="court-modal-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <AnimatedGavel size={34} />
                  <span className="font-pixel" style={{ fontSize: '0.76rem' }}>
                    {activeChallenge.kind === 'objection' ? 'FAMILY COURT!' : 'SAME WORD VOTE!'}
                  </span>
                </div>
                <span className="px-badge px-badge-sole">
                  {Math.max(0, Math.ceil((room.review.challengeEndsAt - nowMs) / 1000))}s
                </span>
              </div>

              <div style={{ padding: '1.15rem', textAlign: 'center' }}>
                <div className="font-arcade" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  {activeChallenge.kind === 'objection'
                    ? `Does this count for ${currentCategory.en}?`
                    : 'Are these two words the SAME answer (5 pts)?'}
                </div>

                <div
                  dir="auto"
                  style={{
                    margin: '0.85rem 0',
                    padding: '0.9rem',
                    background: 'var(--paper-warm)',
                    border: '4px solid var(--ink)',
                    boxShadow: '3px 3px 0 var(--ink)',
                    fontSize: '1.45rem',
                    fontWeight: 900,
                  }}
                >
                  {activeChallenge.targetWord}
                  {activeChallenge.kind === 'same_word' && activeChallenge.linkWithUid && (
                    <>
                      <span style={{ margin: '0 0.5rem', color: 'var(--cobalt)' }}>≡</span>
                      <span>
                        {answersByUid[activeChallenge.linkWithUid]?.entries?.[activeChallenge.categoryId] || 'Word 2'}
                      </span>
                    </>
                  )}
                </div>

                {activeChallenge.kind === 'objection' && activeChallenge.targetUid === user.uid ? (
                  <div className="px-badge px-badge-sole" style={{ padding: '0.55rem 0.9rem' }}>
                    YOUR WORD IS ON TRIAL — WAIT FOR THE JURY!
                  </div>
                ) : myVote ? (
                  <div>
                    <div className="px-badge px-badge-unique stamp-pop" style={{ padding: '0.55rem 0.9rem' }}>
                      VOTE CAST: {myVote.decision === 'accept' ? 'COUNTS / YES' : 'NOPE / NO'}
                    </div>
                    {(() => {
                      const acceptCount = votes.filter((v) => v.decision === 'accept').length;
                      const rejectCount = votes.filter((v) => v.decision === 'reject').length;
                      const total = acceptCount + rejectCount;
                      const pct = total > 0 ? Math.round((acceptCount / total) * 100) : 50;
                      return (
                        <div className="vote-meter-track" style={{ marginTop: '0.75rem', height: 22 }}>
                          <div style={{ width: `${pct}%`, background: 'var(--emerald)', transition: 'width 200ms' }} />
                          <div style={{ flex: 1, background: 'var(--crimson)' }} />
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem' }}>
                    <button
                      type="button"
                      className="px-btn px-btn-emerald px-btn-lg"
                      onClick={() => void handleCastVote('accept')}
                    >
                      {activeChallenge.kind === 'objection' ? 'COUNTS!' : 'YES, SAME!'}
                    </button>
                    <button
                      type="button"
                      className="px-btn px-btn-crimson px-btn-lg"
                      onClick={() => void handleCastVote('reject')}
                    >
                      {activeChallenge.kind === 'objection' ? 'NOPE!' : 'DIFFERENT'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="px-card-dark" style={{ padding: '0.9rem 1rem' }}>
              <div className="font-arcade" style={{ fontSize: '0.74rem', color: 'var(--gold)' }}>
                REVIEWING CATEGORY {room.review.categoryIndex + 1}/{room.settings.categories.length}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginTop: '0.35rem' }}>
                <PixelCategoryIcon icon={currentCategory.icon} size={22} />
                <span className="font-arcade" style={{ fontSize: '1.15rem' }}>
                  {currentCategory.en}
                </span>
              </div>
              {linkPickUid && (
                <div style={{ marginTop: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: '#93c5fd' }}>
                    Tap the matching word to link as Same Word!
                  </span>
                  <button
                    type="button"
                    className="px-btn px-btn-sm"
                    onClick={() => setLinkPickUid(null)}
                  >
                    CANCEL
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Answer list with OBJECTION & SAME WORD buttons */}
          {currentEvaluation.entries.map((entry, idx) => {
            const isMine = entry.playerUid === user.uid;
            const isValid = entry.points > 0;
            const badgeClass =
              entry.points === 15
                ? 'px-badge-sole'
                : entry.points === 10
                  ? 'px-badge-unique'
                  : entry.points === 5
                    ? 'px-badge-dup'
                    : entry.status === 'rejected'
                      ? 'px-badge-rejected'
                      : 'px-badge-zero';

            return (
              <div
                key={entry.playerUid}
                className="px-card"
                style={{
                  padding: '0.85rem 0.95rem',
                  background:
                    linkPickUid === entry.playerUid
                      ? '#dbeafe'
                      : isMine
                        ? '#fff9db'
                        : 'var(--paper-cream)',
                  animation: `rowRevealSlide 220ms steps(4) ${idx * 45}ms backwards`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <PixelAvatar avatarId={entry.avatarId} size={38} animate={entry.points === 15 ? 'celebrate' : 'none'} />
                    <span className="font-body" dir="auto" style={{ fontWeight: 800 }}>
                      {entry.playerName} {isMine ? '(You)' : ''}
                    </span>
                  </div>
                  <span className={`px-badge ${badgeClass} stamp-pop`}>+{entry.points}</span>
                </div>

                <div
                  dir="auto"
                  className={`answer-word-display ${!isValid && entry.rawText ? 'struck' : ''}`}
                  style={{ margin: '0.55rem 0' }}
                >
                  {entry.rawText || '—'}
                </div>

                {!activeChallenge && entry.rawText && (
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="px-btn px-btn-crimson px-btn-sm"
                      onClick={() => void handleObjection(entry.playerUid, entry.rawText)}
                    >
                      OBJECTION!
                    </button>
                    {isValid && (
                      <button
                        type="button"
                        className={`px-btn px-btn-sm ${linkPickUid === entry.playerUid ? 'px-btn-cobalt' : ''}`}
                        onClick={() => void handleSameWordTap(entry.playerUid, entry.rawText)}
                      >
                        {linkPickUid === entry.playerUid
                          ? 'PICK 2ND...'
                          : linkPickUid
                            ? 'LINK WITH THIS'
                            : 'SAME WORD'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* SCOREBOARD / PODIUM ON PHONE */}
      {(room.phase === 'SCOREBOARD' || room.phase === 'PODIUM') && (
        <section className="px-card" style={{ padding: '1.5rem', textAlign: 'center', overflow: 'hidden' }}>
          {room.phase === 'PODIUM' && myRank === 1 && (
            <PixelConfettiBurst triggerKey="phone-win" count={24} continuous />
          )}
          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.85rem', marginBottom: '0.6rem' }}>
              <div className="bob-8bit">
                <PixelTrophyIcon size={46} />
              </div>
              <PixelAvatar
                avatarId={myPlayer?.avatarId || AVATARS[0].id}
                size={64}
                animate={myRank === 1 ? 'celebrate' : 'bounce'}
                showCrown={myRank === 1}
              />
            </div>
            <h2 className="font-pixel" style={{ fontSize: '1.02rem', margin: '0.45rem 0' }}>
              {room.phase === 'PODIUM' ? 'FINAL RESULT!' : `ROUND ${room.roundIndex + 1} TALLIED`}
            </h2>
            <div className="font-arcade" style={{ fontSize: '1.35rem', color: 'var(--cobalt)', margin: '0.6rem 0' }}>
              YOU ARE #{myRank || 1} • <AnimatedCounter value={myTotalScore} suffix=" PTS" />
            </div>
            <div className="px-badge px-badge-unique stamp-pop" style={{ marginBottom: '1rem' }}>
              +{room.roundScores[user.uid] ?? 0} THIS ROUND
            </div>
            <p className="font-body" style={{ color: 'var(--ink-muted)', marginBottom: 0 }}>
              {room.phase === 'PODIUM'
                ? 'Check out the victory podium on the TV!'
                : 'Watch the TV for the next round!'}
            </p>
          </div>
        </section>
      )}
    </main>
  );
};
