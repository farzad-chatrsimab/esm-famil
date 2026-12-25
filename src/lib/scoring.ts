import type {
  AnswerSheetDoc,
  CategoryDef,
  LetterEntry,
  PlayerDoc,
  ReviewState,
} from '../types/game';

/**
 * Normalizes Persian, Arabic, and Latin text for fair duplicate comparison
 * and starting-letter validation.
 */
export function normalizeAnswer(raw: string): string {
  if (!raw) return '';

  let s = raw
    .trim()
    .normalize('NFKC')
    // Strip Persian/Arabic diacritics & tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize Arabic variants to Persian
    .replace(/ي/g, 'ی')
    .replace(/ى/g, 'ی')
    .replace(/ئ/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/ۀ/g, 'ه')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    // Collapse ZWNJ and punctuation to spaces
    .replace(/[\u200C\u200D]/g, ' ')
    .replace(/[.,!?;:'"`~()[\]{}\-_\\/]+/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

  // Strip common leading English articles for fair letter & duplicate matching
  s = s.replace(/^(the|a|an)\s+/i, '').trim();
  return s;
}

/**
 * Checks whether a raw answer begins with one of the round letter's valid prefixes.
 */
export function matchesRoundLetter(raw: string, letter: LetterEntry | null): boolean {
  if (!letter) return true;
  const norm = normalizeAnswer(raw);
  if (!norm) return false;
  // Sort prefixes longest-first so digraphs like "ch" or "sh" match cleanly
  const sorted = [...letter.prefixes].sort((a, b) => b.length - a.length);
  return sorted.some((prefix) => norm.startsWith(normalizeAnswer(prefix)));
}

export type EntryStatus =
  | 'empty'
  | 'wrong_letter'
  | 'rejected'
  | 'sole'
  | 'unique'
  | 'duplicate';

export interface EvaluatedEntry {
  playerUid: string;
  playerName: string;
  avatarId: string;
  rawText: string;
  normalized: string;
  startsWithLetter: boolean;
  override: 'valid' | 'invalid' | null;
  status: EntryStatus;
  points: 0 | 5 | 10 | 15;
  /** Non-null integer when part of a 2+ player duplicate group (for shared badge color) */
  duplicateGroupIndex: number | null;
  linkedWithUids: string[];
}

export interface CategoryEvaluation {
  categoryId: string;
  entries: EvaluatedEntry[];
  validCount: number;
}

class UnionFind {
  private parent = new Map<string, string>();

  find(x: string): string {
    const p = this.parent.get(x);
    if (!p || p === x) {
      this.parent.set(x, x);
      return x;
    }
    const root = this.find(p);
    this.parent.set(x, root);
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }
}

/**
 * Evaluates all players' answers for a single category using the authentic
 * 15 / 10 / 5 / 0 Esm Famil scoring rules:
 * - 15 pts: Only player with a valid answer in this category (when >= 2 players exist)
 * - 10 pts: Valid unique answer (multiple players answered, no duplicate)
 * -  5 pts: Valid duplicate answer (exact normalized match or manual Same-Word link)
 * -  0 pts: Blank, wrong starting letter (unless overridden valid), or rejected
 */
export function evaluateCategory(
  players: PlayerDoc[],
  answersByUid: Record<string, AnswerSheetDoc>,
  categoryId: string,
  letter: LetterEntry | null,
  review: ReviewState | undefined
): CategoryEvaluation {
  const catOverrides = review?.overrides?.[categoryId] ?? {};
  const manualGroups = review?.duplicateLinks?.[categoryId] ?? [];

  // Step 1: Determine validity for every player
  const prelim = players.map((player) => {
    const rawText = (answersByUid[player.ownerId]?.entries?.[categoryId] ?? '').trim();
    const normalized = normalizeAnswer(rawText);
    const startsWithLetter = rawText.length > 0 && matchesRoundLetter(rawText, letter);
    const override = catOverrides[player.ownerId] ?? null;

    let isValid = false;
    let invalidReason: 'empty' | 'wrong_letter' | 'rejected' | null = null;

    if (!rawText) {
      isValid = false;
      invalidReason = 'empty';
    } else if (override === 'invalid') {
      isValid = false;
      invalidReason = 'rejected';
    } else if (override === 'valid') {
      isValid = true;
    } else if (!startsWithLetter) {
      isValid = false;
      invalidReason = 'wrong_letter';
    } else {
      isValid = true;
    }

    return {
      player,
      rawText,
      normalized,
      startsWithLetter,
      override,
      isValid,
      invalidReason,
    };
  });

  const validItems = prelim.filter((p) => p.isValid);
  const validUidSet = new Set(validItems.map((p) => p.player.ownerId));

  // Step 2: Build duplicate groups via Union-Find (exact normalized match + manual links)
  const uf = new UnionFind();
  for (const item of validItems) {
    uf.find(item.player.ownerId);
  }

  // Exact normalized duplicate grouping (ignore spaces for Persian compound words like "قورمه سبزی" vs "قورمه‌سبزی")
  const normKeyToFirstUid = new Map<string, string>();
  for (const item of validItems) {
    const compactKey = item.normalized.replace(/\s+/g, '');
    const existing = normKeyToFirstUid.get(compactKey);
    if (existing) {
      uf.union(existing, item.player.ownerId);
    } else {
      normKeyToFirstUid.set(compactKey, item.player.ownerId);
    }
  }

  // Manual cross-language / fuzzy "Same Word" links ("uidA|uidB" strings)
  for (const pairStr of manualGroups) {
    const validMembers = String(pairStr)
      .split('|')
      .filter((uid) => validUidSet.has(uid));
    for (let i = 1; i < validMembers.length; i += 1) {
      uf.union(validMembers[0], validMembers[i]);
    }
  }

  // Collect group sizes & assign visual group colors to 2+ member clusters
  const rootToUids = new Map<string, string[]>();
  for (const item of validItems) {
    const root = uf.find(item.player.ownerId);
    const list = rootToUids.get(root) ?? [];
    list.push(item.player.ownerId);
    rootToUids.set(root, list);
  }

  const rootToColorIdx = new Map<string, number>();
  let nextGroupColor = 0;
  for (const [root, members] of rootToUids.entries()) {
    if (members.length >= 2) {
      rootToColorIdx.set(root, nextGroupColor);
      nextGroupColor += 1;
    }
  }

  const validCount = validItems.length;
  const soleBonusEligible = players.length >= 2 && validCount === 1;

  // Step 3: Compute final points & status
  const entries: EvaluatedEntry[] = prelim.map((item) => {
    if (!item.isValid) {
      return {
        playerUid: item.player.ownerId,
        playerName: item.player.name,
        avatarId: item.player.avatarId,
        rawText: item.rawText,
        normalized: item.normalized,
        startsWithLetter: item.startsWithLetter,
        override: item.override,
        status: item.invalidReason ?? 'empty',
        points: 0,
        duplicateGroupIndex: null,
        linkedWithUids: [],
      };
    }

    const root = uf.find(item.player.ownerId);
    const members = rootToUids.get(root) ?? [item.player.ownerId];
    const isDuplicate = members.length >= 2;

    if (isDuplicate) {
      return {
        playerUid: item.player.ownerId,
        playerName: item.player.name,
        avatarId: item.player.avatarId,
        rawText: item.rawText,
        normalized: item.normalized,
        startsWithLetter: item.startsWithLetter,
        override: item.override,
        status: 'duplicate',
        points: 5,
        duplicateGroupIndex: rootToColorIdx.get(root) ?? 0,
        linkedWithUids: members.filter((uid) => uid !== item.player.ownerId),
      };
    }

    if (soleBonusEligible) {
      return {
        playerUid: item.player.ownerId,
        playerName: item.player.name,
        avatarId: item.player.avatarId,
        rawText: item.rawText,
        normalized: item.normalized,
        startsWithLetter: item.startsWithLetter,
        override: item.override,
        status: 'sole',
        points: 15,
        duplicateGroupIndex: null,
        linkedWithUids: [],
      };
    }

    return {
      playerUid: item.player.ownerId,
      playerName: item.player.name,
      avatarId: item.player.avatarId,
      rawText: item.rawText,
      normalized: item.normalized,
      startsWithLetter: item.startsWithLetter,
      override: item.override,
      status: 'unique',
      points: 10,
      duplicateGroupIndex: null,
      linkedWithUids: [],
    };
  });

  return {
    categoryId,
    entries,
    validCount,
  };
}

export function computeRoundTotals(
  players: PlayerDoc[],
  answersByUid: Record<string, AnswerSheetDoc>,
  categories: CategoryDef[],
  letter: LetterEntry | null,
  review: ReviewState | undefined
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const p of players) {
    totals[p.ownerId] = 0;
  }

  for (const cat of categories) {
    const evalResult = evaluateCategory(players, answersByUid, cat.id, letter, review);
    for (const entry of evalResult.entries) {
      totals[entry.playerUid] = (totals[entry.playerUid] ?? 0) + entry.points;
    }
  }

  return totals;
}
