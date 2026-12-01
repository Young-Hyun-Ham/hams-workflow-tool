(() => {
  const storageKey = 'hams-workflow-theme';
  const root = document.documentElement;
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let preference;

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch {
    // Keep the toggle usable when storage is unavailable.
  }

  const currentTheme = () => preference ?? (systemTheme.matches ? 'dark' : 'light');
  root.dataset.theme = currentTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('#theme-toggle');

    function applyTheme() {
      const theme = currentTheme();
      root.dataset.theme = theme;
      toggle.setAttribute('aria-pressed', theme === 'dark');
      toggle.title = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
    }

    toggle.addEventListener('click', () => {
      preference = currentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme();
      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // The selected theme still applies for this page view.
      }
    });
    systemTheme.addEventListener('change', applyTheme);
    applyTheme();
    toggle.hidden = false;
  });
})();
