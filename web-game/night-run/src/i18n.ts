export type Lang = 'zh' | 'en';

const LANG_KEY = 'nightrun:lang';

function detectInitialLang(): Lang {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'en' || param === 'zh') return param;
    try {
      const saved = window.localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'zh') return saved;
    } catch {
      // ignore blocked storage
    }
    const nav = (navigator.language || '').toLowerCase();
    if (nav.startsWith('en')) return 'en';
  }
  return 'zh';
}

let currentLang: Lang = detectInitialLang();
const listeners = new Set<(lang: Lang) => void>();

export function getLang(): Lang {
  return currentLang;
}

export function isZh(): boolean {
  return currentLang === 'zh';
}

export function setLang(next: Lang, persist = true): void {
  if (next === currentLang) return;
  currentLang = next;
  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore blocked storage
    }
  }
  listeners.forEach((fn) => fn(currentLang));
}

export function toggleLang(): Lang {
  const next: Lang = currentLang === 'zh' ? 'en' : 'zh';
  setLang(next);
  return next;
}

export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function tr(zh: string, en: string): string {
  return currentLang === 'zh' ? zh : en;
}

export function feelLabel(feel: 'Flowing' | 'Twisty' | 'Wild'): string {
  if (currentLang === 'en') return feel;
  if (feel === 'Flowing') return '流畅高速';
  if (feel === 'Twisty') return '连续弯道';
  return '急弯狂野';
}

export function carColorName(id: 'yellow' | 'green' | 'purple' | 'red'): string {
  if (currentLang === 'en') {
    return id === 'yellow' ? 'Yellow' : id === 'green' ? 'Green' : id === 'purple' ? 'Purple' : 'Red';
  }
  return id === 'yellow' ? '明黄涂装' : id === 'green' ? '翠绿涂装' : id === 'purple' ? '霓紫涂装' : '绯红涂装';
}
