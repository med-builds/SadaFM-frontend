import type { UserSummaryResponse } from '../../../core/auth/auth.models';

/**
 * Last-known peer summaries so Chats rows show real names on revisit while the
 * fresh batch loads in the background. Summaries are public profile data
 * (name, avatar, country, language), so the cache is shared across accounts
 * on this browser; nothing private is stored. Best-effort: quota, private
 * mode and corrupt entries just mean no cache.
 */
const KEY = 'sadafm:profile-cache:v1';
const MAX_ENTRIES = 200;
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface CachedProfile {
  readonly profile: UserSummaryResponse;
  readonly savedAt: number;
}

type CacheShape = Record<string, CachedProfile>;

function isSummary(value: unknown): value is UserSummaryResponse {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<UserSummaryResponse>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.username === 'string' &&
    typeof candidate.displayName === 'string' &&
    typeof candidate.nativeLanguage === 'string' &&
    (candidate.avatarUrl === undefined ||
      candidate.avatarUrl === null ||
      typeof candidate.avatarUrl === 'string') &&
    (candidate.countryCode === undefined ||
      candidate.countryCode === null ||
      typeof candidate.countryCode === 'string')
  );
}

function readCache(win: Window | null): CacheShape {
  try {
    const parsed: unknown = JSON.parse(win?.localStorage.getItem(KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const now = Date.now();
    const entries: CacheShape = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') continue;
      const { profile, savedAt } = entry as Partial<CachedProfile>;
      if (
        isSummary(profile) &&
        profile.id === id &&
        typeof savedAt === 'number' &&
        now - savedAt < TTL_MS
      ) {
        entries[id] = { profile, savedAt };
      }
    }
    return entries;
  } catch {
    return {};
  }
}

/** Cached summaries for the requested ids; expired or corrupt entries are ignored. */
export function readCachedProfiles(
  win: Window | null,
  ids: readonly string[],
): ReadonlyMap<string, UserSummaryResponse> {
  const cache = readCache(win);
  const found = new Map<string, UserSummaryResponse>();
  for (const id of ids) {
    const entry = cache[id];
    if (entry) found.set(id, entry.profile);
  }
  return found;
}

/** Merges fresh summaries into the cache, evicting the oldest beyond the cap. */
export function rememberProfiles(
  win: Window | null,
  profiles: readonly UserSummaryResponse[],
): void {
  if (!profiles.length) return;
  try {
    const cache = readCache(win);
    const now = Date.now();
    for (const profile of profiles) {
      if (isSummary(profile)) cache[profile.id] = { profile, savedAt: now };
    }
    const kept = Object.entries(cache)
      .sort((a, b) => b[1].savedAt - a[1].savedAt)
      .slice(0, MAX_ENTRIES);
    win?.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Rows still render from the fresh batch without storage.
  }
}
