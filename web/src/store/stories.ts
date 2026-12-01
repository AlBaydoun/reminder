import { create } from 'zustand';

/**
 * Which full-screen story is open: the introduction, or a weekly recap.
 *
 * Kept apart from the UI store because both are opened from several places —
 * first run, Settings, Today, Progress — and closed from inside themselves.
 */
interface StoriesState {
  onboarding: boolean;
  /** The recap on screen: which week (its last day), or the last seven days when unset. */
  recap: { endDay?: string; fromPrompt?: boolean } | null;
  openOnboarding(): void;
  closeOnboarding(): void;
  openRecap(options?: { endDay?: string; fromPrompt?: boolean }): void;
  closeRecap(): void;
}

export const useStories = create<StoriesState>((set) => ({
  onboarding: false,
  recap: null,
  openOnboarding: () => set({ onboarding: true, recap: null }),
  closeOnboarding: () => set({ onboarding: false }),
  openRecap: (options = {}) => set({ recap: options, onboarding: false }),
  closeRecap: () => set({ recap: null }),
}));
