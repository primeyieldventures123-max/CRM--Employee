import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { api } from './api';

const OTA_VERSION_KEY = 'sangamam_ota_version';

/**
 * Checks the backend for a newer OTA web bundle and applies it silently on native Android.
 * Failures (offline, server down, web browser) are safely ignored so normal app usage is unaffected.
 */
export async function checkAndApplyOtaUpdate(): Promise<void> {
  try {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    await CapacitorUpdater.notifyAppReady();

    const res = await api.get<{
      version: string;
      url?: string;
      proxyPath?: string;
    }>('/app-update/latest', { timeout: 8000 });

    const latestVersion = res.data?.version;
    if (!latestVersion) return;

    const currentVersion = localStorage.getItem(OTA_VERSION_KEY);
    if (currentVersion === latestVersion) return;

    const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');
    const bundleUrl =
      res.data.url || (res.data.proxyPath && baseUrl ? `${baseUrl}${res.data.proxyPath}` : '');
    if (!bundleUrl) return;

    const bundle = await CapacitorUpdater.download({
      url: bundleUrl,
      version: latestVersion,
    });

    if (bundle?.id) {
      localStorage.setItem(OTA_VERSION_KEY, latestVersion);
      await CapacitorUpdater.set(bundle);
    }
  } catch {
    // Intentionally silent: offline or update server errors must never block the app
  }
}
