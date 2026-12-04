// English and Simplified Chinese. The language is fixed for a page load:
// `?lang=zh` or `?lang=en`, then the last choice, then the browser language.
// Text in code is written as tr('English', '中文'); text in index.html carries
// its Chinese in data-zh attributes.

export type Language = 'en' | 'zh';

const storageKey = 'wetland-birdwatching.language';

const readStored = () => {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
};

const requested = new URLSearchParams(window.location.search).get('lang') ?? readStored() ?? navigator.language;

export const language: Language = requested?.toLowerCase().startsWith('zh') ? 'zh' : 'en';

export const tr = (en: string, zh: string) => (language === 'zh' ? zh : en);

export const setLanguage = (next: Language) => {
  try {
    window.localStorage.setItem(storageKey, next);
  } catch {
    // Storage can be blocked in sandboxed frames; the URL still carries the choice.
  }
  const url = new URL(window.location.href);
  url.searchParams.set('lang', next);
  window.location.replace(url);
};

// Swaps the static page text to Chinese. Runs before the world is generated so
// the loading screen is already in the right language.
export const applyStaticText = () => {
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  if (language !== 'zh') return;
  document.title = '湿地观鸟';
  document.querySelectorAll<HTMLElement>('[data-zh]').forEach((element) => {
    element.textContent = element.dataset.zh ?? element.textContent;
  });
  document.querySelectorAll<HTMLElement>('[data-zh-html]').forEach((element) => {
    element.innerHTML = element.dataset.zhHtml ?? element.innerHTML;
  });
  document.querySelectorAll<HTMLElement>('[data-zh-label]').forEach((element) => {
    element.setAttribute('aria-label', element.dataset.zhLabel ?? '');
    if (element.title) element.title = element.dataset.zhLabel ?? element.title;
  });
};
