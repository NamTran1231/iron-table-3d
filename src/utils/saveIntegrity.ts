import { FighterStats, PlayerProgress, StatKey } from '../types';

const SALT = 'IRON_TABLE_V2_ANTI_TAMPER_9F3A7C';
const STAT_KEYS: StatKey[] = [
  'pronation',
  'cupping',
  'rising',
  'backPressure',
  'sidePressure',
  'press',
];

export const MIN_STAT_KG = 14;
export const MAX_STAT_KG = 155;

/** Deterministic 32-bit FNV-1a salted hash for client save integrity */
function computeIntegritySig(payload: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const input = `${SALT}::${payload}::${payload.length}`;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
}

/** Clamps and sanitizes any FighterStats object (used for both local load & PeerJS Online PvP) */
export function sanitizeFighterStats(
  raw: Partial<FighterStats> | undefined,
  fallbackKg = 24
): FighterStats {
  const out = {} as FighterStats;
  for (const key of STAT_KEYS) {
    const val = Number(raw?.[key]);
    if (!Number.isFinite(val)) {
      out[key] = fallbackKg;
    } else {
      out[key] = Math.round(Math.max(MIN_STAT_KG, Math.min(MAX_STAT_KG, val)) * 10) / 10;
    }
  }
  return out;
}

/** Encodes and signs PlayerProgress so plain JSON edits in DevTools fail verification */
export function encodeSignedSave(progress: PlayerProgress): string {
  const clean: PlayerProgress = {
    ...progress,
    stats: sanitizeFighterStats(progress.stats),
    prHistory: sanitizeFighterStats(progress.prHistory),
    cash: Math.max(0, Math.min(999999, Math.round(Number(progress.cash) || 0))),
    rankedElo: Math.max(800, Math.min(3500, Math.round(Number(progress.rankedElo ?? 1000)))),
  };
  const json = JSON.stringify(clean);
  const sig = computeIntegritySig(json);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return JSON.stringify({ v: 2, sig, data: b64 });
}

export interface DecodeSaveResult {
  progress: Partial<PlayerProgress> | null;
  tampered: boolean;
}

/**
 * Decodes and verifies a saved string.
 * - Valid v2 signed saves pass verification and are sanitized.
 * - Any modified v2 signature or out-of-range raw JSON edit is flagged as tampered.
 */
export function decodeSignedSave(raw: string | null): DecodeSaveResult {
  if (!raw) return { progress: null, tampered: false };
  try {
    const parsed = JSON.parse(raw);

    // Signed v2 envelope
    if (parsed && parsed.v === 2 && typeof parsed.data === 'string' && typeof parsed.sig === 'string') {
      const json = decodeURIComponent(escape(atob(parsed.data)));
      const expected = computeIntegritySig(json);
      if (expected !== parsed.sig) {
        return { progress: null, tampered: true };
      }
      const data = JSON.parse(json) as Partial<PlayerProgress>;
      return {
        progress: {
          ...data,
          stats: sanitizeFighterStats(data.stats),
          prHistory: sanitizeFighterStats(data.prHistory),
        },
        tampered: false,
      };
    }

    // Reject unverified plain JSON edits that try to inject inflated stats
    if (parsed && parsed.stats) {
      const vals = Object.values(parsed.stats).map(Number);
      const suspicious = vals.some((v) => !Number.isFinite(v) || v > 135 || v < 10);
      if (suspicious) {
        return { progress: null, tampered: true };
      }
      // One-time safe migration for legitimate legacy saves
      return {
        progress: {
          ...parsed,
          stats: sanitizeFighterStats(parsed.stats),
          prHistory: sanitizeFighterStats(parsed.prHistory),
        },
        tampered: false,
      };
    }

    return { progress: null, tampered: true };
  } catch {
    return { progress: null, tampered: true };
  }
}
