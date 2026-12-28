import { isNativePlatform } from './native';

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=town.sml.app';
export const APP_STORE_URL = (import.meta.env.VITE_APP_STORE_URL as string | undefined)?.trim() || '';

export type MobileStoreTarget = {
  platform: 'android' | 'ios';
  storeName: 'Google Play' | 'App Store';
  url: string;
};

export function getMobileStoreTarget(): MobileStoreTarget | null {
  if (isNativePlatform || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return null;
  }

  const ua = navigator.userAgent || '';
  const isAndroid = /android/i.test(ua);
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (/macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);

  if (isAndroid) {
    return {
      platform: 'android',
      storeName: 'Google Play',
      url: PLAY_STORE_URL,
    };
  }

  if (isIos && APP_STORE_URL) {
    return {
      platform: 'ios',
      storeName: 'App Store',
      url: APP_STORE_URL,
    };
  }

  return null;
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true
  );
}
