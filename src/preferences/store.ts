import { STORAGE_KEYS } from "../shared/constants.ts";
import type {
  AppErrorCode,
  LanguagePreference,
  ThemePreference,
} from "../shared/types.ts";

export interface Preferences {
  readonly language: LanguagePreference;
  readonly theme: ThemePreference;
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
  load(): Promise<StorageResult>;
  setLanguage(value: LanguagePreference): Promise<StorageResult>;
  setTheme(value: ThemePreference): Promise<StorageResult>;
  subscribe(listener: (preferences: Preferences) => void): () => void;
}
export function createPreferenceStore(storage: SyncStorage): PreferenceStore {
  let snapshot: Preferences = Object.freeze({
    language: "auto",
    theme: "auto",
  });
  let generation = 0;
  let pending: Promise<StorageResult> = Promise.resolve({ warning: null });
  const listeners = new Set<(preferences: Preferences) => void>();

  function apply(value: Preferences) {
    snapshot = Object.freeze(value);
    for (const listener of listeners) listener(snapshot);
  }

  function save(value: Preferences): Promise<StorageResult> {
    generation++;
    apply(value);
    // Serialize writes so an older request cannot persist after a newer choice.
    pending = pending.then(async () => {
      try {
        await storage.set({
          [STORAGE_KEYS.language]: value.language,
          [STORAGE_KEYS.theme]: value.theme,
        });
        return { warning: null };
      } catch {
        return { warning: "storage-write-failed" };
      }
    });
    return pending;
  }

  return {
    getSnapshot: () => snapshot,
    async load() {
      const loadingGeneration = ++generation;
      try {
        const values = await storage.get([
          STORAGE_KEYS.language,
          STORAGE_KEYS.theme,
        ]);
        if (generation === loadingGeneration) {
          const language = values[STORAGE_KEYS.language];
          const theme = values[STORAGE_KEYS.theme];
          apply({
            language:
              language === "en" || language === "zh-CN" ? language : "auto",
            theme: theme === "light" || theme === "dark" ? theme : "auto",
          });
        }
        return { warning: null };
      } catch {
        return { warning: "storage-read-failed" };
      }
    },
    setLanguage: (language) => save({ ...snapshot, language }),
    setTheme: (theme) => save({ ...snapshot, theme }),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
