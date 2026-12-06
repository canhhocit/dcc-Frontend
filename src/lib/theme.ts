import type { ThemePreference } from '@/types/api';

const STORAGE_KEY = 'dcc-theme';

export function getStoredTheme(): ThemePreference {
  return 'light';
}

export function persistThemeLocally(_theme: ThemePreference): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, 'light');
  } catch {
    // ignore storage errors
  }
}

export function resolveTheme(_theme: ThemePreference): 'light' {
  return 'light';
}

export function applyThemeToDocument(_theme: ThemePreference): 'light' {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.remove('dark');
    root.classList.add('light');
    root.style.colorScheme = 'light';
  }
  return 'light';
}
