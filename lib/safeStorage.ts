/**
 * Safe local storage utility with automatic QuotaExceededError recovery and cleanup.
 */

const BLOATED_KEY_PREFIXES = [
  "cached_",
  "novel_vol_",
  "novel_series_",
  "translation-cache-",
  "offline_vol_",
] as const;

function isBloatedStorageKey(key: string): boolean {
  for (let i = 0; i < BLOATED_KEY_PREFIXES.length; i++) {
    if (key.startsWith(BLOATED_KEY_PREFIXES[i])) return true;
  }
  return false;
}

export function cleanupBloatedLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && isBloatedStorageKey(k)) {
        keysToRemove.push(k);
      }
    }
    for (let i = 0; i < keysToRemove.length; i++) {
      localStorage.removeItem(keysToRemove[i]);
    }
    if (keysToRemove.length > 0) {
      console.info(`Cleaned up ${keysToRemove.length} bloated cache keys from localStorage.`);
    }
  } catch (e) {
    console.warn("Error cleaning up localStorage:", e);
  }
}

export function safeLocalStorageSetItem(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err: any) {
    // If quota exceeded, aggressively purge bloated cached items and retry
    if (
      err?.name === "QuotaExceededError" ||
      err?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      err?.code === 22 ||
      err?.code === 1014
    ) {
      console.warn("localStorage quota exceeded. Purging temporary caches...");
      try {
        cleanupBloatedLocalStorage();
        localStorage.setItem(key, value);
        return true;
      } catch (retryErr) {
        console.warn(`Failed to set localStorage key "${key}" even after cleanup:`, retryErr);
        return false;
      }
    }
    return false;
  }
}

export function safeLocalStorageGetItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeLocalStorageGetJson<T = unknown>(key: string): T | null {
  const raw = safeLocalStorageGetItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function safeLocalStorageRemoveItem(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {}
}

// Defer module-load cleanup to idle time so initial hydration is never blocked.
if (typeof window !== "undefined") {
  try {
    const win = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
    if (typeof win.requestIdleCallback === "function") {
      win.requestIdleCallback(() => cleanupBloatedLocalStorage(), { timeout: 2000 });
    } else if (typeof setTimeout === "function") {
      setTimeout(() => cleanupBloatedLocalStorage(), 500);
    }
  } catch {}
}
