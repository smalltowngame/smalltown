import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { KeepAwake } from '@capacitor-community/keep-awake';

export const isNativePlatform = Capacitor.isNativePlatform();

export async function triggerWakeVibration(): Promise<void> {
  if (isNativePlatform) {
    try {
      await Haptics.notification({ type: NotificationType.Warning });
      await Haptics.vibrate({ duration: 280 });
      return;
    } catch {
      // fall through to web vibration
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate([180, 90, 220]);
  }
}

export async function triggerTapHaptic(): Promise<void> {
  if (isNativePlatform) {
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
      // ignore
    }
  }
}

export async function setScreenKeepAwake(active: boolean): Promise<void> {
  if (!isNativePlatform) return;
  try {
    if (active) {
      await KeepAwake.keepAwake();
    } else {
      await KeepAwake.allowSleep();
    }
  } catch {
    // ignore on unsupported devices
  }
}

export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!isNativePlatform) return () => {};
  let handle: { remove: () => Promise<void> } | null = null;
  let cancelled = false;
  void CapApp.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      void CapApp.exitApp();
    }
  }).then((h) => {
    if (cancelled) {
      void h.remove();
    } else {
      handle = h;
    }
  });
  return () => {
    cancelled = true;
    if (handle) {
      void handle.remove();
    }
  };
}

// Keep compatibility hook for any legacy references
export function installLegacyDeviceShim(): void {
  const win = window as unknown as { Device?: { vibrate: () => void } };
  if (!win.Device) {
    win.Device = {
      vibrate: () => {
        void triggerWakeVibration();
      },
    };
  }
}
