import { LOCALES, STORAGE_KEYS } from "../shared/constants.ts";
import type {
  AppErrorCode,
  LanguagePreference,
  ResolvedTheme,
} from "../shared/types.ts";
import { type MatchMedia, readSystemTheme } from "./theme.ts";

export interface Preferences {
  readonly language: LanguagePreference;
  readonly theme: ResolvedTheme;
}
export interface SyncStorage {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(values: Record<string, unknown>): Promise<void>;
}
export type StorageWarning = Extract<
  AppErrorCode,
  "storage-read-failed" | "storage-write-failed"
>;
export interface StorageResult {
  readonly warning: StorageWarning | null;
}
export interface PreferenceStore {
  getSnapshot(): Preferences;
  load(matchMedia?: MatchMedia): Promise<StorageResult>;
  setLanguage(value: LanguagePreference): Promise<StorageResult>;
  setTheme(value: ResolvedTheme): Promise<StorageResult>;
  subscribe(listener: (preferences: Preferences) => void): () => void;
}
export function createPreferenceStore(storage: SyncStorage): PreferenceStore {
  let snapshot: Preferences = Object.freeze({
    language: "auto",
    theme: "light",
  });
  let generation = 0;
  let readFailed = false;
  let pending: Promise<StorageResult> = Promise.resolve({ warning: null });
  const listeners = new Set<(preferences: Preferences) => void>();

  function apply(value: Preferences) {
    snapshot = Object.freeze(value);
    for (const listener of listeners) listener(snapshot);
  }

  function save(
    value: Preferences,
    changed: keyof Preferences,
  ): Promise<StorageResult> {
    generation++;
    apply(value);
    // After a failed read the other field may only be a temporary fallback.
    if (readFailed) return persist({ [STORAGE_KEYS[changed]]: value[changed] });
    return persist({
      [STORAGE_KEYS.language]: value.language,
      [STORAGE_KEYS.theme]: value.theme,
    });
  }

  function persist(values: Record<string, unknown>): Promise<StorageResult> {
    // Serialize writes so an older request cannot persist after a newer choice.
    pending = pending.then(async () => {
      try {
        await storage.set(values);
        return { warning: null };
      } catch {
        return { warning: "storage-write-failed" };
      }
    });
    return pending;
  }

  return {
    getSnapshot: () => snapshot,
    async load(matchMedia) {
      const loadingGeneration = ++generation;
      try {
        const values = await storage.get([
          STORAGE_KEYS.language,
          STORAGE_KEYS.theme,
        ]);
        if (generation === loadingGeneration) {
          readFailed = false;
          const language = values[STORAGE_KEYS.language];
          const stored = values[STORAGE_KEYS.theme];
          const saved = stored === "light" || stored === "dark";
          const theme = saved ? stored : readSystemTheme(matchMedia);
          apply({
            language: LOCALES.find((key) => key === language) ?? "auto",
            theme,
          });
          // Migrate missing, invalid and legacy auto values without touching language.
          if (!saved && generation === loadingGeneration)
            return persist({ [STORAGE_KEYS.theme]: theme });
        }
        return { warning: null };
      } catch {
        if (generation === loadingGeneration) readFailed = true;
        return { warning: "storage-read-failed" };
      }
    },
    setLanguage: (language) => save({ ...snapshot, language }, "language"),
    setTheme: (theme) => save({ ...snapshot, theme }, "theme"),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
