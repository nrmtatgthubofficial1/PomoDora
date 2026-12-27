import type { DeviceClass } from '../types/state';

export function detectDeviceClass(): DeviceClass {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isTabletUa = /iPad|Tablet|PlayBook|Silk/i.test(ua);
  if (isTabletUa || (!isMobileUa && w >= 680 && w <= 1080 && navigator.maxTouchPoints > 1)) {
    return 'tablet';
  }
  if (isMobileUa || w < 680 || (w < 920 && h > w)) {
    return 'mobile';
  }
  return 'desktop';
}

export function getBrowserLabel(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent;
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true);
  let os = 'Device';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';
  return isStandalone ? `${os} App` : os;
}

export function getDefaultDeviceName(deviceClass: DeviceClass): string {
  const label = getBrowserLabel();
  if (deviceClass === 'mobile') return `${label} Phone`;
  if (deviceClass === 'tablet') return `${label} Tablet`;
  return `${label} PC`;
}

export function generateDeviceId(): string {
  try {
    const arr = new Uint8Array(6);
    crypto.getRandomValues(arr);
    return `dev-${Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')}`;
  } catch {
    return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
}

export function triggerHaptic(pattern: number | number[] = 18): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

export async function requestWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinel> };
    };
    if (nav.wakeLock) {
      return await nav.wakeLock.request('screen');
    }
  } catch {
    // ignore if unsupported or blocked
  }
  return null;
}

export function sendLocalNotification(title: string, body: string): void {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const iconUrl = `${import.meta.env.BASE_URL}icon-192.png`;
      new Notification(title, {
        body,
        icon: iconUrl,
        badge: iconUrl,
        tag: 'pomodora-phase',
      });
    }
  } catch {
    // ignore
  }
}
