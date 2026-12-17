import { ref } from 'vue';

const THEME_KEY = 'flashlearn_theme';

const isDark = ref<boolean>(false);

function applyThemeClass(dark: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', dark);
}

export function initTheme(): void {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark' || saved === 'light') {
    isDark.value = saved === 'dark';
  } else if (typeof window !== 'undefined' && window.matchMedia) {
    isDark.value = window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  applyThemeClass(isDark.value);
}

export function useTheme() {
  function toggleTheme(): void {
    isDark.value = !isDark.value;
    localStorage.setItem(THEME_KEY, isDark.value ? 'dark' : 'light');
    applyThemeClass(isDark.value);
  }

  return {
    isDark,
    toggleTheme,
  };
}
