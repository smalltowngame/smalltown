import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

interface OtaManifest {
  version: string;
  url: string;
  checksum?: string;
}

const OTA_MANIFEST_URL =
  import.meta.env.VITE_OTA_MANIFEST_URL || 'https://smltown.pages.dev/ota/latest.json';

let checking = false;

async function checkAndQueueOtaUpdate(): Promise<void> {
  if (!Capacitor.isNativePlatform() || checking) return;
  checking = true;
  try {
    const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return;
    const manifest = (await res.json()) as OtaManifest;
    if (!manifest?.version || !manifest?.url) return;

    const current = await CapacitorUpdater.current();
    const currentVersion = current?.bundle?.version || 'builtin';
    if (currentVersion === manifest.version) return;

    const downloaded = await CapacitorUpdater.download({
      url: manifest.url,
      version: manifest.version,
      ...(manifest.checksum ? { checksum: manifest.checksum } : {}),
    });

    // Apply cleanly on next background or app restart so active games are never interrupted.
    await CapacitorUpdater.next({ id: downloaded.id });
  } catch {
    // Stay quietly on current bundled version when offline or unreachable.
  } finally {
    checking = false;
  }
}

export function initSelfHostedOta(): void {
  if (!Capacitor.isNativePlatform()) return;

  // Tell native updater the current bundle booted cleanly so it never rolls back.
  void CapacitorUpdater.notifyAppReady().catch(() => {});

  // Check shortly after startup, then whenever the app returns to foreground.
  window.setTimeout(() => {
    void checkAndQueueOtaUpdate();
  }, 2500);

  void CapApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      void checkAndQueueOtaUpdate();
    }
  });
}
