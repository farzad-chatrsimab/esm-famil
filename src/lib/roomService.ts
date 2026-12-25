import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AnswerSheetDoc,
  ChallengeDoc,
  PlayerDoc,
  ReviewState,
  RoomDoc,
  RoomSettings,
  VoteDoc,
} from '../types/game';

export { serverTimestamp };

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function createEmptyReviewState(): ReviewState {
  return {
    categoryIndex: 0,
    overrides: {},
    duplicateLinks: {},
    activeChallengeId: null,
    challengeEndsAt: 0,
    lastVerdict: null,
  };
}

export async function createRoom(hostUser: User, settings: RoomSettings): Promise<RoomDoc> {
  let roomCode = generateRoomCode();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await getDoc(doc(db, 'rooms', roomCode)).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}`)
    );
    if (!existing.exists()) break;
    roomCode = generateRoomCode();
  }

  const now = Date.now();
  const cleanHostName = (hostUser.displayName || 'Arcade Host').trim().slice(0, 40) || 'Arcade Host';
  const roomDoc: RoomDoc = {
    roomCode,
    hostUid: hostUser.uid,
    hostName: cleanHostName,
    phase: 'LOBBY',
    settings,
    roundIndex: 0,
    usedLetters: [],
    currentLetter: null,
    roundStartedAt: 0,
    roundServerStartedAt: null,
    roundEndsAt: 0,
    stoppedByUid: '',
    stoppedByName: '',
    review: createEmptyReviewState(),
    scores: {},
    roundScores: {},
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'rooms', roomCode), roomDoc);
    return roomDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${roomCode}`);
  }
}

export async function fetchRoom(roomCode: string): Promise<RoomDoc | null> {
  const normalized = roomCode.trim().toUpperCase();
  if (!/^[A-Z2-9]{4}$/.test(normalized)) return null;
  try {
    const snap = await getDoc(doc(db, 'rooms', normalized));
    return snap.exists() ? (snap.data() as RoomDoc) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `rooms/${normalized}`);
  }
}

export type RoomUpdatePatch = Partial<
  Omit<RoomDoc, 'roomCode' | 'hostUid' | 'createdAt' | 'roundServerStartedAt'>
> & {
  roundServerStartedAt?: RoomDoc['roundServerStartedAt'] | FieldValue;
};

export async function updateRoomState(roomCode: string, patch: RoomUpdatePatch): Promise<void> {
  const path = `rooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      ...patch,
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchPlayerInRoom(
  roomCode: string,
  uid: string
): Promise<PlayerDoc | null> {
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `rooms/${cleanCode}/players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', cleanCode, 'players', uid));
    return snap.exists() ? (snap.data() as PlayerDoc) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function joinRoomAsPlayer(
  roomCode: string,
  user: User,
  name: string,
  avatarId: string
): Promise<PlayerDoc> {
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `rooms/${cleanCode}/players/${user.uid}`;
  const cleanName = name.trim().slice(0, 24) || 'Player';
  const cleanAvatar = avatarId.slice(0, 24);
  const playerRef = doc(db, 'rooms', cleanCode, 'players', user.uid);

  const existing = await fetchPlayerInRoom(cleanCode, user.uid);
  if (existing) {
    try {
      await updateDoc(playerRef, {
        name: cleanName,
        avatarId: cleanAvatar,
        ready: true,
      });
      return {
        ...existing,
        name: cleanName,
        avatarId: cleanAvatar,
        ready: true,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  const playerDoc: PlayerDoc = {
    ownerId: user.uid,
    roomCode: cleanCode,
    name: cleanName,
    avatarId: cleanAvatar,
    ready: true,
    stopPressedRound: -1,
    stopPressedRoundStartedAt: null,
    joinedAt: Date.now(),
  };

  try {
    await setDoc(playerRef, playerDoc);
    return playerDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePlayerProfile(
  roomCode: string,
  uid: string,
  patch: Partial<
    Pick<PlayerDoc, 'name' | 'avatarId' | 'ready' | 'stopPressedRound' | 'stopPressedRoundStartedAt'>
  >
): Promise<void> {
  const path = `rooms/${roomCode}/players/${uid}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', uid), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removePlayerFromRoom(roomCode: string, playerUid: string): Promise<void> {
  const path = `rooms/${roomCode}/players/${playerUid}`;
  try {
    await deleteDoc(doc(db, 'rooms', roomCode, 'players', playerUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAnswerSheet(
  roomCode: string,
  roundIndex: number,
  uid: string,
  entries: Record<string, string>,
  submitted: boolean
): Promise<void> {
  const answerId = `${roundIndex}_${uid}`;
  const path = `rooms/${roomCode}/answers/${answerId}`;

  const sanitized: Record<string, string> = {};
  for (const [k, v] of Object.entries(entries)) {
    const key = k.slice(0, 48);
    const val = String(v ?? '').slice(0, 80);
    if (key && val.trim().length > 0) {
      sanitized[key] = val;
    }
  }

  const sheet: AnswerSheetDoc = {
    ownerId: uid,
    roomCode,
    roundIndex,
    entries: sanitized,
    submitted,
    updatedAt: Date.now(),
  };

  try {
    await setDoc(doc(db, 'rooms', roomCode, 'answers', answerId), sheet);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchOwnAnswerSheet(
  roomCode: string,
  roundIndex: number,
  uid: string
): Promise<AnswerSheetDoc | null> {
  const answerId = `${roundIndex}_${uid}`;
  const path = `rooms/${roomCode}/answers/${answerId}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', roomCode, 'answers', answerId));
    return snap.exists() ? (snap.data() as AnswerSheetDoc) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function raiseChallenge(
  roomCode: string,
  user: User,
  raisedByName: string,
  params: {
    roundIndex: number;
    categoryId: string;
    targetUid: string;
    targetWord: string;
    kind: 'objection' | 'same_word';
    linkWithUid?: string;
  }
): Promise<string> {
  const cleanCat = params.categoryId.slice(0, 48);
  const cleanTarget = params.targetUid.slice(0, 128);
  const cleanLink = params.kind === 'same_word' ? (params.linkWithUid ?? '').slice(0, 128) : '';
  const challengeId =
    params.kind === 'same_word'
      ? `${params.roundIndex}_${cleanCat}_lnk_${cleanTarget}_${cleanLink}_${user.uid}`
      : `${params.roundIndex}_${cleanCat}_obj_${cleanTarget}_${user.uid}`;
  const path = `rooms/${roomCode}/challenges/${challengeId}`;

  const payload: Omit<ChallengeDoc, 'id'> = {
    ownerId: user.uid,
    raisedByName: raisedByName.trim().slice(0, 40) || 'Player',
    roomCode,
    roundIndex: params.roundIndex,
    categoryId: cleanCat,
    targetUid: cleanTarget,
    targetWord: params.targetWord.trim().slice(0, 80),
    kind: params.kind,
    linkWithUid: cleanLink,
    status: 'open',
    createdAt: Date.now(),
  };

  try {
    await setDoc(doc(db, 'rooms', roomCode, 'challenges', challengeId), payload);
    return challengeId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function resolveChallengeDoc(roomCode: string, challengeId: string): Promise<void> {
  const path = `rooms/${roomCode}/challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'challenges', challengeId), {
      status: 'resolved',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function castChallengeVote(
  roomCode: string,
  user: User,
  challengeId: string,
  decision: 'accept' | 'reject'
): Promise<void> {
  const voteId = `${challengeId}_${user.uid}`;
  const path = `rooms/${roomCode}/votes/${voteId}`;
  const payload: Omit<VoteDoc, 'id'> = {
    ownerId: user.uid,
    roomCode,
    challengeId,
    decision,
    createdAt: Date.now(),
  };
  try {
    await setDoc(doc(db, 'rooms', roomCode, 'votes', voteId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

async function deleteSubcollections(
  roomCode: string,
  subcollections: ReadonlyArray<'votes' | 'challenges' | 'answers' | 'players'>
): Promise<void> {
  for (const sub of subcollections) {
    const colRef = collection(db, 'rooms', roomCode, sub);
    try {
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        let batch = writeBatch(db);
        let count = 0;
        for (const docSnap of snap.docs) {
          batch.delete(docSnap.ref);
          count += 1;
          if (count >= 400) {
            await batch.commit();
            batch = writeBatch(db);
            count = 0;
          }
        }
        if (count > 0) {
          await batch.commit();
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `rooms/${roomCode}/${sub}`);
    }
  }
}

/**
 * Clears answers, challenges, and votes before starting a fresh match in the same room.
 */
export async function clearRoomRoundData(roomCode: string): Promise<void> {
  await deleteSubcollections(roomCode, ['votes', 'challenges', 'answers']);
}

/**
 * Deletes every subcollection document and the parent room document so finished
 * family games leave zero leftover data in Firestore.
 */
export async function wipeRoomCompletely(roomCode: string): Promise<void> {
  await deleteSubcollections(roomCode, ['votes', 'challenges', 'answers', 'players']);

  try {
    await deleteDoc(doc(db, 'rooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `rooms/${roomCode}`);
  }
}

export function subscribeRoom(
  roomCode: string,
  onData: (room: RoomDoc | null) => void,
  onErr?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'rooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as RoomDoc) : null);
    },
    (err) => {
      if (onErr) onErr(err);
      else handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}`);
    }
  );
}

export function subscribePlayers(
  roomCode: string,
  onData: (players: PlayerDoc[]) => void,
  onErr?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'rooms', roomCode, 'players'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as PlayerDoc)
        .sort((a, b) => a.joinedAt - b.joinedAt);
      onData(list);
    },
    (err) => {
      if (onErr) onErr(err);
      else handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/players`);
    }
  );
}

export function subscribeRoundAnswers(
  roomCode: string,
  roundIndex: number,
  onData: (answersByUid: Record<string, AnswerSheetDoc>) => void,
  onErr?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'rooms', roomCode, 'answers'),
    where('roundIndex', '==', roundIndex)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, AnswerSheetDoc> = {};
      for (const d of snap.docs) {
        const data = d.data() as AnswerSheetDoc;
        map[data.ownerId] = data;
      }
      onData(map);
    },
    (err) => {
      if (onErr) onErr(err);
      else handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/answers`);
    }
  );
}

export function subscribeRoundChallenges(
  roomCode: string,
  roundIndex: number,
  onData: (challenges: ChallengeDoc[]) => void,
  onErr?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'rooms', roomCode, 'challenges'),
    where('roundIndex', '==', roundIndex)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ChallengeDoc, 'id'>) }))
        .sort((a, b) => a.createdAt - b.createdAt);
      onData(list);
    },
    (err) => {
      if (onErr) onErr(err);
      else handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/challenges`);
    }
  );
}

export function subscribeChallengeVotes(
  roomCode: string,
  challengeId: string,
  onData: (votes: VoteDoc[]) => void,
  onErr?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'rooms', roomCode, 'votes'),
    where('challengeId', '==', challengeId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VoteDoc, 'id'>),
      }));
      onData(list);
    },
    (err) => {
      if (onErr) onErr(err);
      else handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/votes`);
    }
  );
}

export function subscribeHostedRooms(
  hostUid: string,
  onData: (rooms: RoomDoc[]) => void,
  onErr?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'rooms'), where('hostUid', '==', hostUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as RoomDoc)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      onData(list);
    },
    (err) => {
      if (onErr) onErr(err);
      else handleFirestoreError(err, OperationType.LIST, 'rooms');
    }
  );
}
