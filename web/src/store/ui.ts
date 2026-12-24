import { create } from 'zustand';
import { detectLocale, dictionaryFor, localeMeta, translate, type Vars } from '../i18n';
import { ensureFont, fontById } from '../lib/fonts';
import type { Dictionary } from '../i18n/en';
import type { Locale } from '../lib/types';

export type Theme = 'dark' | 'light';
export type MotionLevel = 'full' | 'balanced' | 'calm';
/** Colour themes: the accent pair the whole app — buttons, rings, the aurora behind everything — is drawn in. */
export const ACCENTS = ['nebula', 'aurora', 'sunset', 'ocean', 'rose', 'mono'] as const;
export type Accent = (typeof ACCENTS)[number];

export interface Toast {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warn' | 'error';
  /** Optional inline action, e.g. "Undo" right after a voice command. */
  action?: { label: string; run: () => void };
  duration: number;
}

interface UiState {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  dict: Dictionary;
  theme: Theme;
  motion: MotionLevel;
  /** Empty string means the built-in typeface. */
  interfaceFont: string;
  /** Resolved from motion + device capability + prefers-reduced-motion. */
  effects: { threeD: boolean; particles: boolean; heavyBlur: boolean };
  toasts: Toast[];
  commandPaletteOpen: boolean;
  voiceOpen: boolean;
  captureOpen: boolean;
  moreOpen: boolean;
  detailItemId: string | null;

  setLocale(locale: Locale): void;
  setTheme(theme: Theme): void;
  accent: Accent;
  setAccent(accent: Accent): void;
  setMotion(motion: MotionLevel): void;
  setInterfaceFont(fontId: string): void;
  t(path: string, vars?: Vars): string;
  toast(message: string, tone?: Toast['tone'], options?: { action?: Toast['action']; duration?: number }): string;
  dismissToast(id: string): void;
  setCommandPalette(open: boolean): void;
  setVoiceOpen(open: boolean): void;
  setCapture(open: boolean): void;
  setMore(open: boolean): void;
  openDetail(id: string | null): void;
}

/**
 * Devices tell us a surprising amount before we render anything: core count,
 * declared memory and the reduced-motion preference. A four-core phone with
 * 2 GB should not be asked to run a bloom-post-processed WebGL scene.
 */
function deviceTier(): MotionLevel {
  if (typeof window === 'undefined') return 'balanced';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'calm';
  const memory = (navigator as any).deviceMemory as number | undefined;
  const cores = navigator.hardwareConcurrency ?? 4;
  if ((memory !== undefined && memory <= 2) || cores <= 2) return 'calm';
  if ((memory !== undefined && memory <= 4) || cores <= 4) return 'balanced';
  return 'full';
}

function hasWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function effectsFor(motion: MotionLevel) {
  const reduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (motion === 'calm' || reduced) return { threeD: false, particles: false, heavyBlur: false };
  if (motion === 'balanced') return { threeD: hasWebGL(), particles: false, heavyBlur: true };
  return { threeD: hasWebGL(), particles: true, heavyBlur: true };
}

function applyDocument(locale: Locale, theme: Theme, motion: MotionLevel, interfaceFont = '') {
  if (typeof document === 'undefined') return;
  const meta = localeMeta(locale);
  const root = document.documentElement;
  root.lang = locale;
  root.dir = meta.dir;
  root.dataset.theme = theme;
  root.dataset.motion = motion;

  // An inline custom property overrides the per-language default in tokens.css.
  const stack = interfaceFont ? fontById(interfaceFont)?.stack : undefined;
  if (stack) {
    root.style.setProperty('--font', stack);
    void ensureFont(interfaceFont);
  } else {
    root.style.removeProperty('--font');
  }
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'light' ? '#eef1fb' : '#05060f');
}

const storedTheme = (): Theme =>
  (typeof localStorage !== 'undefined' && localStorage.getItem('nexus.theme')) === 'light' ? 'light' : 'dark';

const storedMotion = (): MotionLevel => {
  const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('nexus.motion') : null;
  return raw === 'full' || raw === 'balanced' || raw === 'calm' ? raw : deviceTier();
};

const storedFont = (): string =>
  (typeof localStorage !== 'undefined' && localStorage.getItem('nexus.font')) || '';

const storedAccent = (): Accent => {
  const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('nexus.accent') : null;
  return (ACCENTS as readonly string[]).includes(raw ?? '') ? (raw as Accent) : 'nebula';
};

function applyAccent(accent: Accent) {
  if (typeof document === 'undefined') return;
  if (accent === 'nebula') delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = accent;
}

const initialAccent = storedAccent();
applyAccent(initialAccent);

const initialLocale = detectLocale();
const initialTheme = storedTheme();
const initialMotion = storedMotion();
const initialFont = storedFont();
applyDocument(initialLocale, initialTheme, initialMotion, initialFont);

export const useUi = create<UiState>((set, get) => ({
  locale: initialLocale,
  dir: localeMeta(initialLocale).dir,
  dict: dictionaryFor(initialLocale),
  theme: initialTheme,
  motion: initialMotion,
  interfaceFont: initialFont,
  effects: effectsFor(initialMotion),
  toasts: [],
  commandPaletteOpen: false,
  voiceOpen: false,
  captureOpen: false,
  moreOpen: false,
  detailItemId: null,

  setLocale(locale) {
    localStorage.setItem('nexus.locale', locale);
    applyDocument(locale, get().theme, get().motion, get().interfaceFont);
    set({ locale, dir: localeMeta(locale).dir, dict: dictionaryFor(locale) });
  },

  accent: initialAccent,

  setAccent(accent) {
    try {
      localStorage.setItem('nexus.accent', accent);
    } catch {
      /* the choice still applies for this visit */
    }
    applyAccent(accent);
    set({ accent });
  },

  setTheme(theme) {
    localStorage.setItem('nexus.theme', theme);
    applyDocument(get().locale, theme, get().motion, get().interfaceFont);
    set({ theme });
  },

  setMotion(motion) {
    localStorage.setItem('nexus.motion', motion);
    applyDocument(get().locale, get().theme, motion, get().interfaceFont);
    set({ motion, effects: effectsFor(motion) });
  },

  setInterfaceFont(fontId) {
    localStorage.setItem('nexus.font', fontId);
    applyDocument(get().locale, get().theme, get().motion, fontId);
    set({ interfaceFont: fontId });
  },

  t(path, vars) {
    return translate(get().locale, path, vars);
  },

  toast(message, tone = 'info', options = {}) {
    const id = crypto.randomUUID();
    const duration = options.duration ?? (tone === 'error' ? 7000 : options.action ? 8000 : 4000);
    set((state) => ({ toasts: [...state.toasts, { id, message, tone, action: options.action, duration }] }));
    window.setTimeout(() => get().dismissToast(id), duration);
    return id;
  },

  dismissToast(id) {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  setCommandPalette(open) {
    set({ commandPaletteOpen: open });
  },
  setVoiceOpen(open) {
    set({ voiceOpen: open });
  },
  setCapture(open) {
    set({ captureOpen: open });
  },
  setMore(open) {
    set({ moreOpen: open });
  },
  openDetail(id) {
    set({ detailItemId: id });
  },
}));

/** Convenience hook: `const { t, dict } = useTranslation()`. */
export function useTranslation() {
  const t = useUi((s) => s.t);
  const dict = useUi((s) => s.dict);
  const locale = useUi((s) => s.locale);
  const dir = useUi((s) => s.dir);
  return { t, dict, locale, dir };
}
