import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getLetterPool, pickNextLetter } from '../lib/letters';
import {
  clearRoomRoundData,
  createEmptyReviewState,
  removePlayerFromRoom,
  resolveChallengeDoc,
  serverTimestamp,
  subscribeChallengeVotes,
  subscribePlayers,
  subscribeRoom,
  subscribeRoundAnswers,
  subscribeRoundChallenges,
  updateRoomState,
  wipeRoomCompletely,
} from '../lib/roomService';
import { computeRoundTotals, evaluateCategory } from '../lib/scoring';
import { sfx } from '../lib/sfx';
import type {
  AnswerSheetDoc,
  ChallengeDoc,
  LetterEntry,
  PlayerDoc,
  RoomDoc,
  VoteDoc,
} from '../types/game';
import {
  AnimatedCounter,
  AnimatedGavel,
  MarqueeBulbStrip,
  PixelConfettiBurst,
  PixelFireworks,
} from './ArcadeFX';
import {
  PixelAvatar,
  PixelCategoryIcon,
  PixelGavelIcon,
  PixelSirenIcon,
  PixelTrophyIcon,
} from './PixelAvatar';

interface HostViewProps {
  roomCode: string;
  hostUid: string;
  onExitHome: () => void;
  onError: (msg: string) => void;
}

interface LiveFeedEvent {
  id: number;
  text: string;
  tone: 'normal' | 'first' | 'complete' | 'streak';
}

const DUP_GROUP_LABELS = ['MATCH A', 'MATCH B', 'MATCH C', 'MATCH D'];

export const HostView: React.FC<HostViewProps> = ({
  roomCode,
  hostUid,
  onExitHome,
  onError,
}) => {
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [players, setPlayers] = useState<PlayerDoc[]>([]);
  const [answersByUid, setAnswersByUid] = useState<Record<string, AnswerSheetDoc>>({});
  const [challenges, setChallenges] = useState<ChallengeDoc[]>([]);
  const [votes, setVotes] = useState<VoteDoc[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedLink, setCopiedLink] = useState(false);
  const [spinningPreview, setSpinningPreview] = useState<LetterEntry | null>(null);
  const [sideLetters, setSideLetters] = useState<[string, string]>(['A', 'Z']);
  const [rouletteConfettiKey, setRouletteConfettiKey] = useState(0);
  const [reviewSoleConfettiKey, setReviewSoleConfettiKey] = useState(0);
  const [stageShakeKey, setStageShakeKey] = useState(0);
  const [linkSourceUid, setLinkSourceUid] = useState<string | null>(null);
  const [wiping, setWiping] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  // Realtime live-arena visual & audio tracking
  const [firstByCategory, setFirstByCategory] = useState<Record<string, string>>({});
  const [recentTileFills, setRecentTileFills] = useState<Record<string, number>>({});
  const [playerCallouts, setPlayerCallouts] = useState<Record<string, { text: string; ts: number }>>({});
  const [streakUids, setStreakUids] = useState<Record<string, number>>({});
  const [completedConfetti, setCompletedConfetti] = useState<Record<string, number>>({});
  const [liveFeed, setLiveFeed] = useState<LiveFeedEvent[]>([]);

  const prevPlayerCountRef = useRef<number>(0);
  const prevPhaseRef = useRef<string | null>(null);
  const prevSoleTriggerRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);
  const resolvingRef = useRef<boolean>(false);
  const stopArmedChimedRef = useRef<boolean>(false);

  const prevFilledMapRef = useRef<Record<string, Set<string>>>({});
  const firstByCategoryRef = useRef<Record<string, string>>({});
  const playerFillTimesRef = useRef<Record<string, number[]>>({});
  const feedSeqRef = useRef<number>(1);
  const trackedArenaRoundRef = useRef<number>(-1);

  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/join/${roomCode}`;
  }, [roomCode]);

  // Core room & players realtime subscriptions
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
        onError(err instanceof Error ? err.message : 'Failed to load room.');
      }
    );

    const unsubPlayers = subscribePlayers(
      roomCode,
      (list) => {
        if (list.length > prevPlayerCountRef.current && prevPlayerCountRef.current > 0) {
          sfx.join();
        }
        prevPlayerCountRef.current = list.length;
        setPlayers(list);
      },
      (err) => {
        onError(err instanceof Error ? err.message : 'Failed to sync players.');
      }
    );

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [roomCode, onError]);

  // Reset live arena trackers whenever a new round starts or spins
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'SPINNING' || trackedArenaRoundRef.current !== room.roundIndex) {
      trackedArenaRoundRef.current = room.roundIndex;
      prevFilledMapRef.current = {};
      firstByCategoryRef.current = {};
      playerFillTimesRef.current = {};
      stopArmedChimedRef.current = false;
      setFirstByCategory({});
      setRecentTileFills({});
      setPlayerCallouts({});
      setStreakUids({});
      setCompletedConfetti({});
      setLiveFeed([]);
    }
  }, [room?.phase, room?.roundIndex]);

  // Trigger dramatic screen-shake on STOP_COUNTDOWN transition
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'STOP_COUNTDOWN' && prevPhaseRef.current !== 'STOP_COUNTDOWN') {
      setStageShakeKey((k) => k + 1);
    }
    prevPhaseRef.current = room.phase;
  }, [room?.phase]);

  // Subscribe to current round's answers & challenges
  const roundIndex = room?.roundIndex ?? 0;
  useEffect(() => {
    if (!room) return;
    const unsubAns = subscribeRoundAnswers(roomCode, roundIndex, setAnswersByUid, (err) =>
      onError(err instanceof Error ? err.message : 'Failed to sync answers.')
    );
    const unsubChal = subscribeRoundChallenges(roomCode, roundIndex, setChallenges, (err) =>
      onError(err instanceof Error ? err.message : 'Failed to sync challenges.')
    );
    return () => {
      unsubAns();
      unsubChal();
    };
  }, [roomCode, roundIndex, Boolean(room), onError]);

  // Realtime category-fill diff engine: light up tiles, fire SFX, callouts, streaks & full-sheet confetti!
  useEffect(() => {
    if (!room || (room.phase !== 'PLAYING' && room.phase !== 'STOP_COUNTDOWN')) return;

    const categories = room.settings.categories;
    const totalCats = categories.length;
    const now = Date.now();

    const newEvents: LiveFeedEvent[] = [];
    const tileUpdates: Record<string, number> = {};
    const calloutUpdates: Record<string, { text: string; ts: number }> = {};
    const streakUpdates: Record<string, number> = {};
    const confettiUpdates: Record<string, number> = {};
    let firstChanged = false;

    let highestSound:
      | { kind: 'complete' }
      | { kind: 'streak' }
      | { kind: 'first'; catIdx: number }
      | { kind: 'fill'; catIdx: number }
      | { kind: 'clear' }
      | null = null;

    const promoteSound = (
      candidate: NonNullable<typeof highestSound>
    ) => {
      const rank = { clear: 1, fill: 2, first: 3, streak: 4, complete: 5 };
      if (!highestSound || rank[candidate.kind] > rank[highestSound.kind]) {
        highestSound = candidate;
      }
    };

    for (const p of players) {
      const uid = p.ownerId;
      const sheet = answersByUid[uid];
      const prevSet = prevFilledMapRef.current[uid] ?? new Set<string>();
      const nextSet = new Set<string>();

      categories.forEach((cat, catIdx) => {
        const hasWord = (sheet?.entries?.[cat.id] || '').trim().length > 0;
        if (hasWord) {
          nextSet.add(cat.id);
          if (!prevSet.has(cat.id)) {
            // Newly filled category!
            tileUpdates[`${uid}:${cat.id}`] = now;
            let isFirst = false;
            if (!firstByCategoryRef.current[cat.id]) {
              firstByCategoryRef.current[cat.id] = uid;
              firstChanged = true;
              isFirst = true;
            }

            // Track typing streak (3+ fills within 8 seconds)
            const recentTimes = (playerFillTimesRef.current[uid] || []).filter(
              (t) => now - t < 8000
            );
            recentTimes.push(now);
            playerFillTimesRef.current[uid] = recentTimes;
            const hitStreak = recentTimes.length >= 3;

            const shortCat = cat.en.toUpperCase().slice(0, 12);
            if (isFirst) {
              calloutUpdates[uid] = { text: `1ST ${shortCat}!`, ts: now };
              newEvents.push({
                id: feedSeqRef.current++,
                text: `⚡ ${p.name} WAS FIRST ON "${cat.en.toUpperCase()}"!`,
                tone: 'first',
              });
              promoteSound({ kind: 'first', catIdx });
            } else {
              calloutUpdates[uid] = { text: `GOT ${shortCat}!`, ts: now };
              newEvents.push({
                id: feedSeqRef.current++,
                text: `✓ ${p.name} filled ${cat.en}`,
                tone: 'normal',
              });
              promoteSound({ kind: 'fill', catIdx });
            }

            if (hitStreak) {
              streakUpdates[uid] = now;
              if (recentTimes.length === 3) {
                newEvents.push({
                  id: feedSeqRef.current++,
                  text: `🔥 ${p.name} IS ON A HOT STREAK!`,
                  tone: 'streak',
                });
                promoteSound({ kind: 'streak' });
              }
            }
          }
        } else if (prevSet.has(cat.id)) {
          // Player cleared a previously filled slot
          promoteSound({ kind: 'clear' });
        }
      });

      // Check full sheet completion transition!
      if (nextSet.size === totalCats && prevSet.size < totalCats && totalCats > 0) {
        calloutUpdates[uid] = { text: 'ALL DONE!', ts: now };
        confettiUpdates[uid] = now;
        newEvents.push({
          id: feedSeqRef.current++,
          text: `👑 ${p.name} FILLED ALL ${totalCats} CATEGORIES!`,
          tone: 'complete',
        });
        promoteSound({ kind: 'complete' });
      }

      prevFilledMapRef.current[uid] = nextSet;
    }

    if (firstChanged) {
      setFirstByCategory({ ...firstByCategoryRef.current });
    }
    if (Object.keys(tileUpdates).length > 0) {
      setRecentTileFills((prev) => ({ ...prev, ...tileUpdates }));
    }
    if (Object.keys(calloutUpdates).length > 0) {
      setPlayerCallouts((prev) => ({ ...prev, ...calloutUpdates }));
    }
    if (Object.keys(streakUpdates).length > 0) {
      setStreakUids((prev) => ({ ...prev, ...streakUpdates }));
    }
    if (Object.keys(confettiUpdates).length > 0) {
      setCompletedConfetti((prev) => ({ ...prev, ...confettiUpdates }));
    }
    if (newEvents.length > 0) {
      setLiveFeed((prev) => [...newEvents.reverse(), ...prev].slice(0, 3));
    }

    // Play highest-priority realtime sound effect
    if (highestSound) {
      const sound = highestSound as NonNullable<typeof highestSound>;
      if (sound.kind === 'complete') {
        sfx.sheetComplete();
      } else if (sound.kind === 'streak') {
        sfx.streakPowerup();
      } else if (sound.kind === 'first') {
        sfx.categoryFilled(sound.catIdx, true);
      } else if (sound.kind === 'fill') {
        sfx.categoryFilled(sound.catIdx, false);
      } else if (sound.kind === 'clear') {
        sfx.categoryCleared();
      }
    }
  }, [answersByUid, players, room?.phase, room?.settings.categories]);

  // Subscribe to votes for the currently active courtroom challenge
  const activeChallengeId = room?.review?.activeChallengeId ?? null;
  useEffect(() => {
    if (!activeChallengeId) {
      setVotes([]);
      return;
    }
    setStageShakeKey((k) => k + 1);
    return subscribeChallengeVotes(roomCode, activeChallengeId, setVotes, (err) =>
      onError(err instanceof Error ? err.message : 'Failed to sync votes.')
    );
  }, [roomCode, activeChallengeId, onError]);

  // Clock ticker during timed phases & courtroom sessions
  useEffect(() => {
    const needsTick =
      room?.phase === 'PLAYING' ||
      room?.phase === 'STOP_COUNTDOWN' ||
      Boolean(room?.review?.activeChallengeId);
    if (!needsTick) return;

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);
    return () => window.clearInterval(timer);
  }, [room?.phase, room?.review?.activeChallengeId]);

  const isHost = room?.hostUid === hostUid;

  // Chime the exact moment the 15-second STOP! buzzer arms on TV
  useEffect(() => {
    if (!room || room.phase !== 'PLAYING' || !room.settings.allowStopButton) return;
    if (stopArmedChimedRef.current) return;
    const startRefMs = room.roundServerStartedAt
      ? room.roundServerStartedAt.toMillis()
      : room.roundStartedAt || nowMs;
    if (nowMs - startRefMs >= 15_000) {
      stopArmedChimedRef.current = true;
      sfx.stopArmed();
      setLiveFeed((prev) =>
        [
          {
            id: feedSeqRef.current++,
            text: '🚨 STOP! BUZZER IS NOW ARMED ON ALL PHONES!',
            tone: 'streak' as const,
          },
          ...prev,
        ].slice(0, 3)
      );
    }
  }, [room, nowMs]);

  // Watch for any player slamming STOP! during PLAYING (cryptographically tied to current roundServerStartedAt)
  useEffect(() => {
    if (!room || !isHost || room.phase !== 'PLAYING' || !room.settings.allowStopButton) return;
    const roundStartTs = room.roundServerStartedAt;
    if (!roundStartTs) return;

    const stopper = players.find(
      (p) =>
        p.stopPressedRound === room.roundIndex &&
        p.stopPressedRoundStartedAt != null &&
        p.stopPressedRoundStartedAt.isEqual(roundStartTs)
    );
    if (!stopper) return;

    const stopCountdownEndsAt = Math.min(room.roundEndsAt, Date.now() + 5500);
    sfx.stopSiren();
    void updateRoomState(roomCode, {
      phase: 'STOP_COUNTDOWN',
      roundEndsAt: stopCountdownEndsAt,
      stoppedByUid: stopper.ownerId,
      stoppedByName: stopper.name,
    });
  }, [room, isHost, players, roomCode]);

  // Auto-advance PLAYING / STOP_COUNTDOWN -> REVIEW when timer expires
  useEffect(() => {
    if (!room || !isHost) return;
    if (room.phase !== 'PLAYING' && room.phase !== 'STOP_COUNTDOWN') return;
    if (!room.roundEndsAt) return;

    const remainingSec = Math.ceil((room.roundEndsAt - nowMs) / 1000);
    if (remainingSec <= 10 && remainingSec > 0 && remainingSec !== lastTickSecRef.current) {
      lastTickSecRef.current = remainingSec;
      sfx.timerTick(remainingSec <= 5 || room.phase === 'STOP_COUNTDOWN');
    }

    if (nowMs >= room.roundEndsAt) {
      lastTickSecRef.current = -1;
      sfx.gavel();
      void updateRoomState(roomCode, {
        phase: 'REVIEW',
        review: createEmptyReviewState(),
      });
    }
  }, [room, isHost, nowMs, roomCode]);

  // Mechanical Letter Roulette animation during SPINNING phase
  useEffect(() => {
    if (!room || room.phase !== 'SPINNING') {
      setSpinningPreview(null);
      return;
    }

    const pool = getLetterPool(room.settings.languageMode);
    let step = 0;
    const totalSteps = 18;
    let timeoutId: number | null = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      if (step < totalSteps) {
        const idx = Math.floor(Math.random() * pool.length);
        const preview = pool[idx];
        const prevItem = pool[(idx - 1 + pool.length) % pool.length];
        const nextItem = pool[(idx + 1) % pool.length];
        setSpinningPreview(preview);
        setSideLetters([prevItem.display, nextItem.display]);
        sfx.wheelTick(step);
        step += 1;
        const delay = 62 + step * 14;
        timeoutId = window.setTimeout(tick, delay);
      } else {
        const finalIdx = pool.findIndex((item) => item.id === room.currentLetter?.id);
        const prevItem = pool[(finalIdx - 1 + pool.length) % pool.length] ?? pool[0];
        const nextItem = pool[(finalIdx + 1) % pool.length] ?? pool[pool.length - 1];
        setSpinningPreview(room.currentLetter);
        setSideLetters([prevItem.display, nextItem.display]);
        setRouletteConfettiKey((k) => k + 1);
        sfx.letterLock();
        if (isHost) {
          timeoutId = window.setTimeout(() => {
            if (cancelled) return;
            const started = Date.now();
            void updateRoomState(roomCode, {
              phase: 'PLAYING',
              roundStartedAt: started,
              roundServerStartedAt: serverTimestamp(),
              roundEndsAt: started + room.settings.roundDurationSec * 1000,
            });
          }, 1600);
        }
      }
    };

    tick();
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [room?.phase, room?.roundIndex, room?.currentLetter?.id, isHost, roomCode]);

  // Automatically open Family Court when a player raises an open challenge during REVIEW
  const currentCategory = room?.settings.categories[room.review?.categoryIndex ?? 0] ?? null;

  useEffect(() => {
    if (!room || !isHost || room.phase !== 'REVIEW') return;
    if (room.review.activeChallengeId) return;

    const nextOpen = challenges.find(
      (c) =>
        c.status === 'open' &&
        c.roundIndex === room.roundIndex &&
        c.categoryId === currentCategory?.id
    );
    if (!nextOpen) return;

    sfx.gavel();
    void updateRoomState(roomCode, {
      review: {
        ...room.review,
        activeChallengeId: nextOpen.id,
        challengeEndsAt: Date.now() + 15000,
      },
    });
  }, [room, isHost, challenges, currentCategory?.id, roomCode]);

  const activeChallenge = useMemo(
    () => challenges.find((c) => c.id === activeChallengeId) ?? null,
    [challenges, activeChallengeId]
  );

  // Resolve courtroom challenge helper
  const finalizeChallenge = async (challenge: ChallengeDoc, verdictAccept: boolean) => {
    if (!room || resolvingRef.current) return;
    resolvingRef.current = true;

    try {
      const nextOverrides = { ...(room.review.overrides || {}) };
      const nextLinks = { ...(room.review.duplicateLinks || {}) };
      const catId = challenge.categoryId;

      const activeUidSet = new Set(players.slice(0, 12).map((p) => p.ownerId));
      if (challenge.kind === 'objection') {
        const filteredCatOverrides: Record<string, 'valid' | 'invalid'> = {};
        for (const [k, v] of Object.entries(nextOverrides[catId] || {})) {
          if (activeUidSet.has(k) && Object.keys(filteredCatOverrides).length < 12) {
            filteredCatOverrides[k] = v;
          }
        }
        if (activeUidSet.has(challenge.targetUid)) {
          filteredCatOverrides[challenge.targetUid] = verdictAccept ? 'valid' : 'invalid';
        }
        nextOverrides[catId] = filteredCatOverrides;
      } else if (challenge.kind === 'same_word' && challenge.linkWithUid) {
        if (verdictAccept) {
          const pairKey = [challenge.targetUid, challenge.linkWithUid].sort().join('|');
          const existing = [...(nextLinks[catId] || [])];
          if (!existing.includes(pairKey) && existing.length < 12) {
            existing.push(pairKey);
          }
          nextLinks[catId] = existing;
        }
      }

      const targetPlayer = players.find((p) => p.ownerId === challenge.targetUid);
      const safeWord = challenge.targetWord.trim().slice(0, 80) || 'Word';
      const safeName = (targetPlayer?.name || 'Player').trim().slice(0, 40) || 'Player';
      await resolveChallengeDoc(roomCode, challenge.id);
      await updateRoomState(roomCode, {
        review: {
          ...room.review,
          overrides: nextOverrides,
          duplicateLinks: nextLinks,
          activeChallengeId: null,
          challengeEndsAt: 0,
          lastVerdict: {
            word: safeWord,
            playerName: safeName,
            accepted: verdictAccept,
            kind: challenge.kind,
            timestamp: Date.now(),
          },
        },
      });
      sfx.scoreChime(verdictAccept ? 10 : 0);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to resolve courtroom verdict.');
    } finally {
      resolvingRef.current = false;
    }
  };

  // Auto-resolve courtroom when everyone voted or countdown finishes
  useEffect(() => {
    if (!room || !isHost || !activeChallenge || room.phase !== 'REVIEW') return;
    const eligibleVoters = players.filter((p) =>
      activeChallenge.kind === 'objection' ? p.ownerId !== activeChallenge.targetUid : true
    );
    const acceptVotes = votes.filter((v) => v.decision === 'accept').length;
    const rejectVotes = votes.filter((v) => v.decision === 'reject').length;
    const allVoted = eligibleVoters.length > 0 && votes.length >= eligibleVoters.length;
    const expired = room.review.challengeEndsAt > 0 && nowMs >= room.review.challengeEndsAt;

    if (allVoted || expired) {
      const verdictAccept =
        activeChallenge.kind === 'objection'
          ? acceptVotes >= rejectVotes
          : acceptVotes > rejectVotes;
      void finalizeChallenge(activeChallenge, verdictAccept);
    }
  }, [room, isHost, activeChallenge, players, votes, nowMs]);

  // Host actions
  const startRound = async (nextRoundIdx: number, resetAll = false) => {
    if (!room) return;
    sfx.click();
    if (resetAll) {
      await clearRoomRoundData(roomCode);
    }
    const usedSoFar = resetAll ? [] : room.usedLetters || [];
    const chosenLetter = pickNextLetter(room.settings.languageMode, usedSoFar);
    const activeRoster = players.slice(0, 12);
    const baseScores: Record<string, number> = {};
    for (const p of activeRoster) {
      baseScores[p.ownerId] = resetAll ? 0 : (room.scores[p.ownerId] ?? 0);
    }

    await updateRoomState(roomCode, {
      phase: 'SPINNING',
      roundIndex: nextRoundIdx,
      currentLetter: chosenLetter,
      usedLetters: [...usedSoFar, chosenLetter.id],
      roundStartedAt: 0,
      roundServerStartedAt: null,
      roundEndsAt: 0,
      stoppedByUid: '',
      stoppedByName: '',
      review: createEmptyReviewState(),
      scores: baseScores,
      roundScores: {},
    });
  };

  const forceEndRoundNow = async () => {
    if (!room) return;
    sfx.gavel();
    await updateRoomState(roomCode, {
      phase: 'REVIEW',
      review: createEmptyReviewState(),
    });
  };

  const toggleManualOverride = async (playerUid: string, currentValid: boolean) => {
    if (!room || !currentCategory) return;
    const activeUidSet = new Set(players.slice(0, 12).map((p) => p.ownerId));
    if (!activeUidSet.has(playerUid)) return;
    sfx.voteBlip(!currentValid);
    const catId = currentCategory.id;
    const filteredCatOverrides: Record<string, 'valid' | 'invalid'> = {};
    for (const [k, v] of Object.entries(room.review.overrides?.[catId] || {})) {
      if (activeUidSet.has(k) && Object.keys(filteredCatOverrides).length < 12) {
        filteredCatOverrides[k] = v;
      }
    }
    filteredCatOverrides[playerUid] = currentValid ? 'invalid' : 'valid';
    const nextOverrides = {
      ...(room.review.overrides || {}),
      [catId]: filteredCatOverrides,
    };
    await updateRoomState(roomCode, {
      review: {
        ...room.review,
        overrides: nextOverrides,
      },
    });
  };

  const handleLinkClick = async (playerUid: string) => {
    if (!room || !currentCategory) return;
    if (!linkSourceUid) {
      sfx.click();
      setLinkSourceUid(playerUid);
      return;
    }
    if (linkSourceUid === playerUid) {
      setLinkSourceUid(null);
      return;
    }

    const catId = currentCategory.id;
    const pairKey = [linkSourceUid, playerUid].sort().join('|');
    const existing = [...(room.review.duplicateLinks?.[catId] || [])];
    if (!existing.includes(pairKey) && existing.length < 12) {
      existing.push(pairKey);
    }
    setLinkSourceUid(null);
    sfx.scoreChime(5);

    await updateRoomState(roomCode, {
      review: {
        ...room.review,
        duplicateLinks: {
          ...(room.review.duplicateLinks || {}),
          [catId]: existing,
        },
      },
    });
  };

  const clearManualLinksForCategory = async () => {
    if (!room || !currentCategory) return;
    sfx.click();
    setLinkSourceUid(null);
    const nextLinks = { ...(room.review.duplicateLinks || {}) };
    delete nextLinks[currentCategory.id];
    await updateRoomState(roomCode, {
      review: {
        ...room.review,
        duplicateLinks: nextLinks,
      },
    });
  };

  const navigateCategory = async (delta: number) => {
    if (!room) return;
    const nextIdx = (room.review.categoryIndex ?? 0) + delta;
    if (nextIdx < 0 || nextIdx >= room.settings.categories.length) return;
    setLinkSourceUid(null);
    sfx.click();
    await updateRoomState(roomCode, {
      review: {
        ...room.review,
        categoryIndex: nextIdx,
        lastVerdict: null,
      },
    });
  };

  const commitRoundScores = async () => {
    if (!room) return;
    const activeRoster = players.slice(0, 12);
    const roundTotals = computeRoundTotals(
      activeRoster,
      answersByUid,
      room.settings.categories,
      room.currentLetter,
      room.review
    );
    const updatedTotals: Record<string, number> = {};
    for (const p of activeRoster) {
      updatedTotals[p.ownerId] = (room.scores[p.ownerId] ?? 0) + (roundTotals[p.ownerId] ?? 0);
    }

    const isFinalRound = room.roundIndex + 1 >= room.settings.totalRounds;
    if (isFinalRound) {
      sfx.victory();
    } else {
      sfx.scoreChime(15);
    }

    await updateRoomState(roomCode, {
      phase: isFinalRound ? 'PODIUM' : 'SCOREBOARD',
      scores: updatedTotals,
      roundScores: roundTotals,
    });
  };

  const handleWipeRoom = async () => {
    setWiping(true);
    try {
      await wipeRoomCompletely(roomCode);
      sfx.click();
      onExitHome();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to wipe room data.');
      setWiping(false);
    }
  };

  const copyJoinUrl = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      sfx.join();
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onError('Copy failed — share the 4-letter room code displayed on screen.');
    }
  };

  // Current category evaluation for REVIEW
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

  // Fire pixel confetti when viewing a category with a +15 SOLE winner!
  useEffect(() => {
    if (!room || room.phase !== 'REVIEW' || !currentCategory || !currentEvaluation) return;
    const soleWinner = currentEvaluation.entries.find((e) => e.points === 15);
    if (!soleWinner) return;
    const key = `${room.roundIndex}-${currentCategory.id}-${soleWinner.playerUid}`;
    if (prevSoleTriggerRef.current !== key) {
      prevSoleTriggerRef.current = key;
      setReviewSoleConfettiKey((k) => k + 1);
      sfx.confettiPop();
    }
  }, [room?.phase, room?.roundIndex, currentCategory?.id, currentEvaluation]);

  const rankedPlayers = useMemo(() => {
    if (!room) return [];
    return [...players].sort(
      (a, b) => (room.scores[b.ownerId] ?? 0) - (room.scores[a.ownerId] ?? 0)
    );
  }, [players, room]);

  if (loading) {
    return (
      <main className="page-shell">
        <div className="px-card-dark" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <div className="font-pixel bob-8bit" style={{ color: 'var(--gold)' }}>
            LOADING TV STAGE...
          </div>
        </div>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="page-shell">
        <div className="px-card" style={{ padding: '2rem', textAlign: 'center', maxWidth: 520, margin: '2rem auto' }}>
          <h2 className="font-arcade">ROOM NOT FOUND OR WIPED</h2>
          <p>This game room has ended or its data was deleted.</p>
          <button type="button" className="px-btn px-btn-gold" onClick={onExitHome}>
            BACK TO ARCADE HOME
          </button>
        </div>
      </main>
    );
  }

  const secondsLeft = Math.max(0, Math.ceil((room.roundEndsAt - nowMs) / 1000));
  const totalSec = Math.max(1, room.settings.roundDurationSec);
  const timePct = Math.max(0, Math.min(100, (secondsLeft / totalSec) * 100));
  const hpBarClass =
    room.phase === 'STOP_COUNTDOWN' || timePct <= 18
      ? 'hp-bar-crimson'
      : timePct <= 45
        ? 'hp-bar-gold'
        : 'hp-bar-emerald';

  const courtSecondsLeft = Math.max(0, Math.ceil((room.review.challengeEndsAt - nowMs) / 1000));
  const maxScore = Math.max(1, ...rankedPlayers.map((p) => room.scores[p.ownerId] ?? 0));

  const languageBadgeLabel =
    room.settings.languageMode === 'mixed'
      ? 'BILINGUAL DECK'
      : room.settings.languageMode === 'farsi'
        ? 'PERSIAN DECK'
        : 'ENGLISH A-Z';

  return (
    <main
      key={stageShakeKey > 0 ? `stage-${stageShakeKey}` : 'stage-base'}
      className={`page-shell ${stageShakeKey > 0 ? 'stage-shake' : ''}`}
    >
      {/* Top TV Stage Status Strip */}
      <div
        className="px-card-dark"
        style={{
          padding: '0.8rem 1.15rem',
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
          <span className="px-badge px-badge-sole">TV STAGE</span>
          <span className="font-pixel" style={{ fontSize: '0.92rem', color: 'var(--gold)' }}>
            CODE: {room.roomCode}
          </span>
          <span className="font-arcade" style={{ fontSize: '0.82rem', color: '#cbd5e8' }}>
            ROUND {room.roundIndex + 1} / {room.settings.totalRounds}
          </span>
          <span className="px-badge px-badge-dup">{languageBadgeLabel}</span>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a
            href={joinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-btn px-btn-emerald px-btn-sm"
            onClick={() => sfx.click()}
          >
            + OPEN PHONE CONTROLLER TAB
          </a>
          {isHost && !confirmWipe && (
            <button
              type="button"
              className="px-btn px-btn-crimson px-btn-sm"
              onClick={() => {
                sfx.click();
                setConfirmWipe(true);
              }}
            >
              END &amp; WIPE ROOM
            </button>
          )}
          {isHost && confirmWipe && (
            <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
              <button
                type="button"
                className="px-btn px-btn-crimson px-btn-sm"
                disabled={wiping}
                onClick={handleWipeRoom}
              >
                {wiping ? 'DELETING...' : 'CONFIRM WIPE'}
              </button>
              <button
                type="button"
                className="px-btn px-btn-sm"
                onClick={() => setConfirmWipe(false)}
              >
                CANCEL
              </button>
            </div>
          )}
        </div>
      </div>

      {/* PHASE 1: LOBBY */}
      {room.phase === 'LOBBY' && (
        <div className="tv-lobby-grid">
          {/* Left: QR Code & Animated Room Code Marquee */}
          <section className="px-card" style={{ padding: '1.35rem', textAlign: 'center' }}>
            <div className="font-arcade" style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
              SCAN ON YOUR PHONE TO JOIN
            </div>
            <div className="font-body" style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginBottom: '1rem' }}>
              Point your camera at the QR or type the 4-letter room code
            </div>

            <div
              style={{
                display: 'inline-block',
                padding: '0.85rem',
                background: '#ffffff',
                border: '4px solid var(--ink)',
                boxShadow: '5px 5px 0 var(--ink)',
                marginBottom: '1.1rem',
              }}
            >
              <QRCodeSVG value={joinUrl} size={186} level="M" />
            </div>

            <div className="room-code-cabinet">
              <MarqueeBulbStrip count={10} mode="normal" />
              <div className="room-code-display">{room.roomCode}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <button type="button" className="px-btn px-btn-cobalt" onClick={copyJoinUrl}>
                {copiedLink ? 'JOIN LINK COPIED!' : 'COPY JOIN LINK'}
              </button>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', wordBreak: 'break-all' }}>
                {joinUrl}
              </div>
            </div>
          </section>

          {/* Right: Live Character-Select Player Roster & Start Controls */}
          <section className="px-card-dark" style={{ padding: '1.5rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap',
                marginBottom: '1.15rem',
              }}
            >
              <div>
                <h2 className="font-pixel" style={{ margin: 0, fontSize: '1.02rem', color: 'var(--gold)' }}>
                  PLAYER SELECT ({players.length}/12)
                </h2>
                <div className="font-body" style={{ color: '#cbd5e8', fontSize: '0.9rem', marginTop: '0.35rem' }}>
                  {room.settings.categories.length} categories • {room.settings.roundDurationSec}s timer •{' '}
                  {room.settings.totalRounds} rounds
                </div>
              </div>

              {isHost && (
                <button
                  id="btn-start-match"
                  type="button"
                  className={`px-btn px-btn-gold px-btn-lg ${players.length > 0 ? 'px-btn-pulse' : ''}`}
                  disabled={players.length === 0}
                  onClick={() => void startRound(0, true)}
                >
                  START ROUND 1!
                </button>
              )}
            </div>

            {players.length === 0 ? (
              <div className="lobby-empty-stage">
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.8rem', marginBottom: '1rem' }}>
                  <PixelAvatar avatarId="persian-cat" size={46} animate="bounce" />
                  <PixelAvatar avatarId="arcade-bot" size={46} animate="idle" />
                  <PixelAvatar avatarId="astro-kid" size={46} animate="bounce" />
                </div>
                <div className="font-pixel" style={{ fontSize: '0.82rem', color: 'var(--gold)' }}>
                  WAITING FOR CONTROLLERS...
                </div>
                <p style={{ margin: '0.7rem auto 0', fontSize: '0.92rem', maxWidth: 440 }}>
                  Scan the QR code on a phone, or click <strong>+ OPEN PHONE CONTROLLER TAB</strong> above to jump in right from this device!
                </p>
              </div>
            ) : (
              <div className="roster-grid">
                {players.map((p, idx) => (
                  <div
                    key={p.ownerId}
                    className="player-slot"
                    style={{ animationDelay: `${idx * 55}ms` }}
                  >
                    <span className="player-slot-index">P{idx + 1}</span>
                    <PixelAvatar avatarId={p.avatarId} size={64} animate="bounce" />
                    <div className="font-body" dir="auto" style={{ fontWeight: 800, fontSize: '1.08rem' }}>
                      {p.name}
                    </div>
                    <span className="px-badge px-badge-unique">READY!</span>
                    {isHost && (
                      <button
                        type="button"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--crimson)',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          marginTop: '0.1rem',
                        }}
                        onClick={() => void removePlayerFromRoom(roomCode, p.ownerId)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: '1.45rem', borderTop: '3px solid #2b3c5e', paddingTop: '1rem' }}>
              <div className="font-arcade" style={{ fontSize: '0.78rem', color: '#9fb0cf', marginBottom: '0.55rem' }}>
                ACTIVE CATEGORIES
              </div>
              <div className="chip-grid">
                {room.settings.categories.map((cat) => (
                  <span key={cat.id} className="px-badge" style={{ background: '#fdf6e3', color: '#141926' }}>
                    <PixelCategoryIcon icon={cat.icon} size={14} />
                    {cat.en}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* PHASE 2: MECHANICAL SLOT-REEL LETTER ROULETTE */}
      {room.phase === 'SPINNING' && (
        <section className="px-card-dark letter-stage-wrap">
          <MarqueeBulbStrip
            count={18}
            mode={spinningPreview?.id === room.currentLetter?.id ? 'normal' : 'fast'}
          />
          <PixelConfettiBurst triggerKey={rouletteConfettiKey} count={32} />

          <div className="letter-stage">
            <div className="font-pixel" style={{ fontSize: '0.92rem', color: 'var(--emerald)' }}>
              ROUND {room.roundIndex + 1} • LETTER ROULETTE
            </div>

            <div className="slot-reel-machine">
              <div className="slot-reel-side" aria-hidden="true">
                {sideLetters[0]}
              </div>
              <div
                className={`letter-drum ${
                  spinningPreview?.id === room.currentLetter?.id ? 'locked' : 'spinning'
                }`}
              >
                <div className="letter-glyph">{spinningPreview?.display || '?'}</div>
                {spinningPreview?.id === room.currentLetter?.id ? (
                  <div className="px-badge px-badge-unique stamp-pop">
                    LOCKED IN — GET READY!
                  </div>
                ) : (
                  <div className="font-arcade" style={{ fontSize: '0.82rem', opacity: 0.8 }}>
                    SPINNING REELS...
                  </div>
                )}
              </div>
              <div className="slot-reel-side" aria-hidden="true">
                {sideLetters[1]}
              </div>
            </div>

            {spinningPreview?.hintEn && (
              <div className="font-arcade" style={{ color: '#cbd5e8', fontSize: '0.95rem' }}>
                {spinningPreview.hintEn}
              </div>
            )}
          </div>
        </section>
      )}

      {/* PHASE 3 & 4: PLAYING & STOP_COUNTDOWN — REALTIME CATEGORY MATRIX ARENA */}
      {(room.phase === 'PLAYING' || room.phase === 'STOP_COUNTDOWN') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {room.phase === 'STOP_COUNTDOWN' && (
            <div className="stop-alarm-banner">
              <MarqueeBulbStrip count={18} mode="alarm" />
              <div className="stop-alarm-body">
                <PixelSirenIcon size={34} />
                <div>
                  <div className="font-pixel" style={{ fontSize: 'clamp(0.95rem, 2.4vw, 1.4rem)' }}>
                    STOP! — {room.stoppedByName} SLAMMED THE BUZZER!
                  </div>
                  <div className="font-arcade" style={{ marginTop: '0.35rem', fontSize: '1.1rem' }}>
                    PENCILS DOWN IN {secondsLeft}s!
                  </div>
                </div>
                <PixelSirenIcon size={34} />
              </div>
            </div>
          )}

          <div className="playing-grid">
            {/* Left Console: Active Letter, Energy Timer & 15s STOP Arming Gauge */}
            <section
              className="px-card-gold"
              style={{
                padding: '1.45rem',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: '0.85rem',
              }}
            >
              <div className="font-arcade" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                ROUND {room.roundIndex + 1} LETTER
              </div>
              <div className="letter-glyph">{room.currentLetter?.display}</div>
              {room.currentLetter?.hintEn && (
                <div className="font-arcade" style={{ fontSize: '0.82rem', opacity: 0.85 }}>
                  {room.currentLetter.hintEn}
                </div>
              )}

              {/* Segmented Arcade Timer Clock + Energy Bar */}
              <div
                className={secondsLeft <= 10 ? 'timer-urgent-frame' : ''}
                style={{
                  padding: '0.85rem',
                  background: secondsLeft <= 10 ? 'var(--crimson)' : 'var(--ink)',
                  color: '#ffffff',
                  border: '4px solid var(--ink)',
                  transition: 'background-color 180ms steps(2)',
                }}
              >
                <div className="font-pixel" style={{ fontSize: '2.05rem', marginBottom: '0.55rem' }}>
                  {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:
                  {String(secondsLeft % 60).padStart(2, '0')}
                </div>
                <div className="hp-bar-track">
                  <div className={`hp-bar-fill ${hpBarClass}`} style={{ width: `${timePct}%` }} />
                </div>
                {secondsLeft <= 10 && secondsLeft > 0 && (
                  <div className="font-arcade" style={{ fontSize: '0.72rem', marginTop: '0.45rem', color: 'var(--gold)' }}>
                    FINAL {secondsLeft} SECONDS!
                  </div>
                )}
              </div>

              {/* 15s STOP! Arming Progress Gauge */}
              {room.phase === 'PLAYING' && room.settings.allowStopButton && (() => {
                const startRefMs = room.roundServerStartedAt
                  ? room.roundServerStartedAt.toMillis()
                  : room.roundStartedAt || nowMs;
                const elapsedMs = Math.max(0, nowMs - startRefMs);
                const waitLeft = Math.max(0, Math.ceil((15_000 - elapsedMs) / 1000));
                const armPct = Math.min(100, Math.round((elapsedMs / 15_000) * 100));
                const isArmed = waitLeft === 0;
                return (
                  <div className={`arm-meter-wrap ${isArmed ? 'armed' : ''}`}>
                    <div className="font-arcade" style={{ fontSize: '0.74rem' }}>
                      {isArmed
                        ? 'STOP! BUZZER ARMED — ANY PLAYER CAN STOP!'
                        : `ARMING STOP! BUZZER (${waitLeft}s)`}
                    </div>
                    {!isArmed && (
                      <div className="arm-meter-track">
                        <div className="arm-meter-fill" style={{ width: `${armPct}%` }} />
                      </div>
                    )}
                  </div>
                );
              })()}

              {isHost && (
                <button
                  type="button"
                  className="px-btn px-btn-crimson"
                  onClick={() => void forceEndRoundNow()}
                >
                  END ROUND NOW
                </button>
              )}
            </section>

            {/* Right Arena: Realtime Spoiler-Free Category Matrix + Radar + Live Ticker */}
            <section className="px-card-dark" style={{ padding: '1.35rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  marginBottom: '0.85rem',
                  flexWrap: 'wrap',
                }}
              >
                <h2 className="font-pixel" style={{ margin: 0, fontSize: '0.92rem', color: 'var(--gold)' }}>
                  LIVE CATEGORY RADAR
                </h2>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span className="px-badge px-badge-sole" style={{ fontSize: '0.62rem' }}>
                    GOLD = 1ST TO FILL
                  </span>
                  <span className="px-badge px-badge-unique" style={{ fontSize: '0.62rem' }}>
                    GREEN = FILLED
                  </span>
                </div>
              </div>

              {/* Room-Wide Category Radar Summary Strip */}
              <div className="cat-radar-strip" aria-label="Room-wide category progress">
                {room.settings.categories.map((cat) => {
                  const solvedBy = players.filter(
                    (p) => (answersByUid[p.ownerId]?.entries?.[cat.id] || '').trim().length > 0
                  ).length;
                  const allSolved = players.length > 0 && solvedBy === players.length;
                  return (
                    <span
                      key={cat.id}
                      className={`cat-radar-pill ${
                        allSolved ? 'radar-all' : solvedBy > 0 ? 'radar-active' : ''
                      }`}
                    >
                      <PixelCategoryIcon icon={cat.icon} size={13} />
                      <span>{cat.en}</span>
                      <span>
                        {solvedBy}/{players.length}
                      </span>
                    </span>
                  );
                })}
              </div>

              {/* Live Game-Show Action Ticker */}
              <div className="live-feed-ticker" aria-live="polite">
                {liveFeed.length === 0 ? (
                  <div className="live-feed-item">
                    <span>⚡</span>
                    <span>WATCH TILES LIGHT UP IN REALTIME AS PLAYERS TYPE — WORDS STAY SECRET!</span>
                  </div>
                ) : (
                  liveFeed.map((ev) => (
                    <div
                      key={ev.id}
                      className={`live-feed-item ${
                        ev.tone === 'first'
                          ? 'feed-first'
                          : ev.tone === 'complete'
                            ? 'feed-complete'
                            : ev.tone === 'streak'
                              ? 'feed-streak'
                              : ''
                      }`}
                    >
                      {ev.text}
                    </div>
                  ))
                )}
              </div>

              {/* Per-Player Realtime Category Matrix Cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {players.map((p) => {
                  const sheet = answersByUid[p.ownerId];
                  const totalCats = room.settings.categories.length;
                  const filledCount = room.settings.categories.filter(
                    (c) => (sheet?.entries?.[c.id] || '').trim().length > 0
                  ).length;
                  const isComplete = filledCount === totalCats && totalCats > 0;
                  const isLocked = Boolean(sheet?.submitted);
                  const callout = playerCallouts[p.ownerId];
                  const showCallout = callout && nowMs - callout.ts < 2200;
                  const onStreak = Boolean(streakUids[p.ownerId] && nowMs - streakUids[p.ownerId] < 7000);
                  const justScored = Boolean(callout && nowMs - callout.ts < 900);

                  return (
                    <div
                      key={p.ownerId}
                      className={`player-arena-card ${
                        isComplete ? 'card-all-done' : justScored ? 'card-just-scored' : ''
                      }`}
                    >
                      {completedConfetti[p.ownerId] && (
                        <PixelConfettiBurst triggerKey={completedConfetti[p.ownerId]} count={18} />
                      )}

                      <div className="player-arena-top">
                        <div className="player-avatar-callout-wrap">
                          {showCallout && (
                            <span className="player-mini-callout">{callout.text}</span>
                          )}
                          <PixelAvatar
                            avatarId={p.avatarId}
                            size={48}
                            animate={
                              isComplete || isLocked || justScored
                                ? 'celebrate'
                                : filledCount > 0
                                  ? 'bounce'
                                  : 'idle'
                            }
                            showCrown={isComplete}
                          />
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '0.5rem',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <span className="font-body" dir="auto" style={{ fontWeight: 800, fontSize: '1.04rem' }}>
                                {p.name}
                              </span>
                              {onStreak && (
                                <span className="px-badge streak-badge" style={{ fontSize: '0.6rem' }}>
                                  HOT STREAK!
                                </span>
                              )}
                              {!isLocked && !isComplete && (
                                <span className="typing-dots" aria-label="typing">
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                              {isComplete && (
                                <span className="px-badge px-badge-sole stamp-pop" style={{ fontSize: '0.62rem' }}>
                                  FULL SHEET!
                                </span>
                              )}
                              {isLocked && !isComplete && (
                                <span className="px-badge px-badge-dup" style={{ fontSize: '0.62rem' }}>
                                  LOCKED
                                </span>
                              )}
                              <span className="font-arcade" style={{ fontSize: '0.84rem', color: 'var(--gold)' }}>
                                {filledCount} / {totalCats}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Exact Per-Category Realtime Status Tiles (Zero Word Spoilers!) */}
                      <div className="cat-matrix-grid">
                        {room.settings.categories.map((cat) => {
                          const isFilled = (sheet?.entries?.[cat.id] || '').trim().length > 0;
                          const isFirst = isFilled && firstByCategory[cat.id] === p.ownerId;
                          const fillTs = recentTileFills[`${p.ownerId}:${cat.id}`];
                          const isJustFilled = Boolean(fillTs && nowMs - fillTs < 1200);

                          return (
                            <div
                              key={cat.id}
                              className={`cat-tile ${isFilled ? 'filled' : ''} ${
                                isFirst ? 'first-fill' : ''
                              } ${isJustFilled ? 'just-filled' : ''}`}
                              title={`${p.name} — ${cat.en}: ${
                                isFirst ? 'First to fill!' : isFilled ? 'Filled' : 'Empty'
                              }`}
                            >
                              <span className="cat-tile-icon">
                                <PixelCategoryIcon icon={cat.icon} size={14} />
                              </span>
                              <span className="cat-tile-name">{cat.en}</span>
                              {isFirst && <span className="cat-tile-first-pip">1ST</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* PHASE 5: INTERACTIVE CATEGORY-BY-CATEGORY REVIEW */}
      {room.phase === 'REVIEW' && currentCategory && currentEvaluation && (
        <section className="review-board">
          <PixelConfettiBurst triggerKey={reviewSoleConfettiKey} count={26} />

          <div className="review-board-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div
                style={{
                  background: 'var(--paper-cream)',
                  border: '3px solid var(--ink)',
                  boxShadow: '3px 3px 0 #090d16',
                  padding: '0.45rem',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <PixelCategoryIcon icon={currentCategory.icon} size={30} />
              </div>
              <div>
                <div className="font-arcade" style={{ fontSize: '0.76rem', opacity: 0.92 }}>
                  CATEGORY {room.review.categoryIndex + 1} OF {room.settings.categories.length} • LETTER{' '}
                  {room.currentLetter?.display}
                </div>
                <h2
                  className="font-arcade"
                  style={{ margin: '0.2rem 0 0', fontSize: 'clamp(1.3rem, 2.8vw, 1.9rem)' }}
                >
                  {currentCategory.en}
                </h2>
                <div className="cat-progress-dots" aria-hidden="true">
                  {room.settings.categories.map((cat, idx) => (
                    <span
                      key={cat.id}
                      className={`cat-dot ${
                        idx < room.review.categoryIndex
                          ? 'done'
                          : idx === room.review.categoryIndex
                            ? 'active'
                            : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {linkSourceUid && (
                <button
                  type="button"
                  className="px-btn px-btn-gold px-btn-sm"
                  onClick={() => setLinkSourceUid(null)}
                >
                  PICK 2ND WORD TO LINK (OR CANCEL)
                </button>
              )}
              {(room.review.duplicateLinks?.[currentCategory.id]?.length ?? 0) > 0 && isHost && (
                <button
                  type="button"
                  className="px-btn px-btn-sm"
                  onClick={() => void clearManualLinksForCategory()}
                >
                  CLEAR LINKS
                </button>
              )}
              <button
                type="button"
                className="px-btn px-btn-sm"
                disabled={room.review.categoryIndex <= 0}
                onClick={() => void navigateCategory(-1)}
              >
                ← PREV
              </button>
              {room.review.categoryIndex + 1 < room.settings.categories.length ? (
                <button
                  type="button"
                  className="px-btn px-btn-gold px-btn-sm"
                  onClick={() => void navigateCategory(1)}
                >
                  NEXT CATEGORY →
                </button>
              ) : (
                <button
                  id="btn-finish-review"
                  type="button"
                  className="px-btn px-btn-emerald px-btn-sm px-btn-pulse"
                  onClick={() => void commitRoundScores()}
                >
                  COMMIT SCORES →
                </button>
              )}
            </div>
          </div>

          {/* Animated Verdict Toast Banner */}
          {room.review.lastVerdict && (
            <div
              key={room.review.lastVerdict.timestamp}
              className="verdict-slide-in"
              style={{
                padding: '0.7rem 1.25rem',
                background: room.review.lastVerdict.accepted ? '#dcfce7' : '#ffe4e6',
                borderBottom: '3px solid var(--ink)',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
              }}
            >
              <PixelGavelIcon size={22} />
              <span>
                COURT VERDICT: &ldquo;{room.review.lastVerdict.word}&rdquo; ({room.review.lastVerdict.playerName}) —{' '}
                {room.review.lastVerdict.kind === 'objection'
                  ? room.review.lastVerdict.accepted
                    ? 'APPROVED! COUNTS!'
                    : 'REJECTED! 0 PTS!'
                  : room.review.lastVerdict.accepted
                    ? 'LINKED AS SAME WORD (5 PTS)!'
                    : 'KEPT SEPARATE!'}
              </span>
            </div>
          )}

          {/* Category Answer Rows with Staggered Slide-In */}
          <div key={`cat-rows-${room.review.categoryIndex}`}>
            {currentEvaluation.entries.map((entry, idx) => {
              const isSelectedForLink = linkSourceUid === entry.playerUid;
              const isValidNow = entry.points > 0;
              const isSole = entry.points === 15;
              const badgeClass =
                isSole
                  ? 'px-badge-sole'
                  : entry.points === 10
                    ? 'px-badge-unique'
                    : entry.points === 5
                      ? 'px-badge-dup'
                      : entry.status === 'rejected'
                        ? 'px-badge-rejected'
                        : 'px-badge-zero';

              const statusLabel =
                entry.status === 'sole'
                  ? '+15 SOLE!'
                  : entry.status === 'unique'
                    ? '+10 UNIQUE'
                    : entry.status === 'duplicate'
                      ? `+5 ${DUP_GROUP_LABELS[(entry.duplicateGroupIndex ?? 0) % DUP_GROUP_LABELS.length]}`
                      : entry.status === 'wrong_letter'
                        ? '0 • WRONG LETTER'
                        : entry.status === 'rejected'
                          ? '0 • REJECTED'
                          : '0 • BLANK';

              return (
                <div
                  key={entry.playerUid}
                  className={`review-row ${isSole ? 'review-row-sole' : ''} ${
                    isSelectedForLink ? 'selected-for-link' : ''
                  }`}
                  style={{ animationDelay: `${idx * 55}ms` }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <PixelAvatar
                      avatarId={entry.avatarId}
                      size={46}
                      animate={isSole ? 'celebrate' : 'idle'}
                    />
                    <div className="font-body" dir="auto" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                      {entry.playerName}
                    </div>
                  </div>

                  <div>
                    <div
                      dir="auto"
                      className={`answer-word-display ${!isValidNow && entry.rawText ? 'struck' : ''}`}
                    >
                      {entry.rawText || '—'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span className={`px-badge ${badgeClass} stamp-pop`}>{statusLabel}</span>

                    {isHost && entry.rawText && (
                      <>
                        <button
                          type="button"
                          className={`px-btn px-btn-sm ${isValidNow ? 'px-btn-crimson' : 'px-btn-emerald'}`}
                          onClick={() => void toggleManualOverride(entry.playerUid, isValidNow)}
                          title={isValidNow ? 'Reject word (0 pts)' : 'Approve word'}
                        >
                          {isValidNow ? '✕ REJECT' : '✓ COUNT'}
                        </button>

                        {isValidNow && (
                          <button
                            type="button"
                            className={`px-btn px-btn-sm ${isSelectedForLink ? 'px-btn-cobalt' : ''}`}
                            onClick={() => void handleLinkClick(entry.playerUid)}
                            title="Link two duplicate words as 5 pts"
                          >
                            {isSelectedForLink
                              ? 'SELECTED...'
                              : linkSourceUid
                                ? 'LINK HERE'
                                : 'SAME WORD'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              padding: '0.85rem 1.25rem',
              background: '#e9dec2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
              fontSize: '0.88rem',
              fontWeight: 700,
            }}
          >
            <span>
              Tip: Players can tap <strong>OBJECTION!</strong> or <strong>SAME WORD</strong> on their phones to summon Family Court!
            </span>
            <span className="font-arcade" style={{ fontSize: '0.76rem' }}>
              15 SOLE • 10 UNIQUE • 5 MATCH
            </span>
          </div>
        </section>
      )}

      {/* PHASE 6: DYNAMIC ROUND SCOREBOARD */}
      {room.phase === 'SCOREBOARD' && (
        <section className="px-card-dark" style={{ overflow: 'hidden' }}>
          <MarqueeBulbStrip count={18} mode="normal" />
          <div style={{ padding: '1.75rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div className="font-arcade" style={{ color: 'var(--emerald)', fontSize: '0.9rem' }}>
                ROUND {room.roundIndex + 1} COMPLETE!
              </div>
              <h2 className="font-pixel" style={{ margin: '0.5rem 0 0', color: 'var(--gold)', fontSize: '1.35rem' }}>
                SCOREBOARD
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', maxWidth: 720, margin: '0 auto 1.75rem' }}>
              {rankedPlayers.map((p, idx) => {
                const total = room.scores[p.ownerId] ?? 0;
                const delta = room.roundScores[p.ownerId] ?? 0;
                const barPct = Math.max(6, Math.round((total / maxScore) * 100));
                return (
                  <div
                    key={p.ownerId}
                    className="px-card"
                    style={{
                      padding: '0.95rem 1.2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      background: idx === 0 ? '#fff4cc' : 'var(--paper-cream)',
                      animation: `rowRevealSlide 260ms steps(4) ${idx * 65}ms backwards`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1 }}>
                      <span className="font-pixel" style={{ fontSize: '1rem', width: 34 }}>
                        #{idx + 1}
                      </span>
                      <PixelAvatar
                        avatarId={p.avatarId}
                        size={50}
                        animate={idx === 0 ? 'bounce' : 'idle'}
                        showCrown={idx === 0}
                      />
                      <div style={{ flex: 1 }}>
                        <div className="font-body" dir="auto" style={{ fontWeight: 900, fontSize: '1.12rem' }}>
                          {p.name}
                        </div>
                        <div className="score-bar-track">
                          <div
                            className={`score-bar-fill ${idx === 0 ? 'leader' : ''}`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                      <span className="px-badge px-badge-unique stamp-pop">+{delta}</span>
                      <span className="font-pixel" style={{ fontSize: '1.15rem', minWidth: 74, textAlign: 'right' }}>
                        <AnimatedCounter value={total} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {isHost && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="px-btn px-btn-gold px-btn-lg px-btn-pulse"
                  onClick={() => void startRound(room.roundIndex + 1, false)}
                >
                  START ROUND {room.roundIndex + 2} →
                </button>
                <button
                  type="button"
                  className="px-btn px-btn-dark"
                  onClick={() => {
                    sfx.victory();
                    void updateRoomState(roomCode, { phase: 'PODIUM' });
                  }}
                >
                  FINISH &amp; CROWN WINNER
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* PHASE 7: VICTORY PODIUM WITH FIREWORKS & CONFETTI */}
      {room.phase === 'PODIUM' && (
        <section className="px-card-dark podium-wrap">
          <MarqueeBulbStrip count={18} mode="fast" />
          <PixelFireworks />
          <PixelConfettiBurst triggerKey="podium-live" count={34} continuous />

          <div style={{ padding: '2rem 1.5rem', textAlign: 'center', position: 'relative', zIndex: 2 }}>
            <div className="bob-8bit" style={{ display: 'inline-block', marginBottom: '0.5rem' }}>
              <PixelTrophyIcon size={62} />
            </div>
            <h2 className="font-pixel" style={{ margin: '0.35rem 0', color: 'var(--gold)', fontSize: 'clamp(1.25rem, 3.2vw, 1.9rem)' }}>
              FAMILY CHAMPION!
            </h2>
            <div className="font-arcade" style={{ color: '#cbd5e8', fontSize: '0.95rem', letterSpacing: '0.1em' }}>
              GRAND ARCADE VICTORY PODIUM
            </div>

            <div className="podium-stage">
              {rankedPlayers.slice(0, 3).map((p, i) => (
                <div key={p.ownerId} className={`podium-pillar podium-${i + 1}`}>
                  <span className="font-pixel" style={{ fontSize: i === 0 ? '1.35rem' : '1rem' }}>
                    {i === 0 ? '1ST' : i === 1 ? '2ND' : '3RD'}
                  </span>
                  <PixelAvatar
                    avatarId={p.avatarId}
                    size={i === 0 ? 80 : 62}
                    animate={i === 0 ? 'celebrate' : 'bounce'}
                    showCrown={i === 0}
                  />
                  <div className="font-body" dir="auto" style={{ fontWeight: 900, fontSize: '1.22rem' }}>
                    {p.name}
                  </div>
                  <div className="font-pixel" style={{ fontSize: '1.15rem', marginTop: 'auto' }}>
                    <AnimatedCounter value={room.scores[p.ownerId] ?? 0} suffix=" PTS" />
                  </div>
                </div>
              ))}
            </div>

            {rankedPlayers.length > 3 && (
              <div style={{ maxWidth: 520, margin: '1rem auto 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {rankedPlayers.slice(3).map((p, idx) => (
                  <div
                    key={p.ownerId}
                    style={{
                      background: '#0e162b',
                      border: '3px solid var(--ink)',
                      padding: '0.6rem 1rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span dir="auto" style={{ fontWeight: 700 }}>
                      #{idx + 4} {p.name}
                    </span>
                    <span className="font-pixel" style={{ fontSize: '0.85rem', color: 'var(--gold)' }}>
                      {room.scores[p.ownerId] ?? 0} PTS
                    </span>
                  </div>
                ))}
              </div>
            )}

            {isHost && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.9rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
                <button
                  type="button"
                  className="px-btn px-btn-gold px-btn-lg"
                  onClick={() => void startRound(0, true)}
                >
                  PLAY NEW MATCH
                </button>
                <button
                  type="button"
                  className="px-btn px-btn-crimson px-btn-lg"
                  disabled={wiping}
                  onClick={handleWipeRoom}
                >
                  {wiping ? 'WIPING ROOM DATA...' : 'END GAME & WIPE ROOM DATA'}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* LIVE FAMILY COURT OVERLAY (OBJECTION! / SAME WORD) */}
      {room.phase === 'REVIEW' && activeChallenge && (
        <div className="court-backdrop" role="dialog" aria-modal="true">
          <div className="court-modal">
            <MarqueeBulbStrip count={14} mode="alarm" />
            <div className="court-modal-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <AnimatedGavel size={44} />
                <div>
                  <div className="font-pixel" style={{ fontSize: '0.94rem' }}>
                    {activeChallenge.kind === 'objection' ? 'OBJECTION!' : 'SAME WORD?'}
                  </div>
                  <div style={{ fontSize: '0.84rem', opacity: 0.94, marginTop: '0.2rem' }}>
                    Family Court called by <strong>{activeChallenge.raisedByName}</strong>
                  </div>
                </div>
              </div>
              <span className="px-badge px-badge-sole" style={{ fontSize: '0.95rem' }}>
                {courtSecondsLeft}s
              </span>
            </div>

            <div style={{ padding: '1.45rem', textAlign: 'center' }}>
              <div className="font-arcade" style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                {activeChallenge.kind === 'objection'
                  ? `DOES THIS COUNT FOR "${currentCategory?.en}"?`
                  : 'SHOULD THESE WORDS BE LINKED AS 5-PT DUPLICATES?'}
              </div>

              <div
                dir="auto"
                style={{
                  margin: '1rem 0',
                  padding: '1.05rem',
                  background: 'var(--paper-warm)',
                  border: '4px solid var(--ink)',
                  boxShadow: '4px 4px 0 var(--ink)',
                  fontSize: '1.8rem',
                  fontWeight: 900,
                }}
              >
                {activeChallenge.targetWord}
                {activeChallenge.kind === 'same_word' && activeChallenge.linkWithUid && (
                  <>
                    <span style={{ margin: '0 0.75rem', color: 'var(--cobalt)' }}>≡</span>
                    <span>
                      {answersByUid[activeChallenge.linkWithUid]?.entries?.[activeChallenge.categoryId] || 'Word 2'}
                    </span>
                  </>
                )}
              </div>

              {/* Live Vote Tallies & Voter Pips */}
              {(() => {
                const acceptCount = votes.filter((v) => v.decision === 'accept').length;
                const rejectCount = votes.filter((v) => v.decision === 'reject').length;
                const totalVotes = acceptCount + rejectCount;
                const eligibleCount = players.filter((p) =>
                  activeChallenge.kind === 'objection' ? p.ownerId !== activeChallenge.targetUid : true
                ).length;
                const acceptPct = totalVotes > 0 ? Math.round((acceptCount / totalVotes) * 100) : 50;
                return (
                  <div style={{ margin: '1rem 0 1.25rem' }}>
                    <div
                      className="font-arcade"
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.88rem' }}
                    >
                      <span style={{ color: 'var(--emerald-dark)' }}>
                        {activeChallenge.kind === 'objection' ? 'COUNTS' : 'YES, LINK'}: {acceptCount}
                      </span>
                      <span style={{ color: 'var(--crimson-dark)' }}>
                        {activeChallenge.kind === 'objection' ? 'NOPE' : 'DIFFERENT'}: {rejectCount}
                      </span>
                    </div>
                    <div className="vote-meter-track">
                      <div style={{ width: `${acceptPct}%`, background: 'var(--emerald)', transition: 'width 200ms steps(6)' }} />
                      <div style={{ flex: 1, background: 'var(--crimson)' }} />
                    </div>
                    <div className="voter-pips" aria-label="Live juror votes">
                      {Array.from({ length: Math.max(eligibleCount, totalVotes) }).map((_, idx) => {
                        const vote = votes[idx];
                        return (
                          <span
                            key={idx}
                            className={`voter-pip ${vote ? vote.decision : ''}`}
                          />
                        );
                      })}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '0.5rem' }}>
                      Vote now on your phones! ({totalVotes}/{Math.max(eligibleCount, totalVotes)} voted)
                    </div>
                  </div>
                );
              })()}

              {isHost && (
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="px-btn px-btn-emerald"
                    onClick={() => void finalizeChallenge(activeChallenge, true)}
                  >
                    GAVEL: {activeChallenge.kind === 'objection' ? 'COUNTS!' : 'LINK AS 5 PTS'}
                  </button>
                  <button
                    type="button"
                    className="px-btn px-btn-crimson"
                    onClick={() => void finalizeChallenge(activeChallenge, false)}
                  >
                    GAVEL: {activeChallenge.kind === 'objection' ? 'REJECT (0 PTS)' : 'KEEP SEPARATE'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
