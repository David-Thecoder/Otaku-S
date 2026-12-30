import { Platform, Share } from 'react-native';

export type ShareOutcome = 'shared' | 'copied' | 'dismissed';

/**
 * Cross-platform share: native share sheet, Web Share API when available, clipboard fallback.
 * Never throws; callers can show a confirmation toast.
 */
export async function shareText(message: string, title = 'Jump Star Quiz'): Promise<ShareOutcome> {
  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? (navigator as any) : undefined;
    try {
      if (nav?.share) {
        await nav.share({ title, text: message });
        return 'shared';
      }
    } catch {
      return 'dismissed';
    }
    try {
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(message);
        return 'copied';
      }
    } catch {
      // fall through to legacy copy
    }
    try {
      const doc = (globalThis as any).document;
      if (doc?.body) {
        const area = doc.createElement('textarea');
        area.value = message;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        doc.body.appendChild(area);
        area.select();
        doc.execCommand('copy');
        doc.body.removeChild(area);
        return 'copied';
      }
    } catch {
      return 'dismissed';
    }
    return 'dismissed';
  }
  try {
    const result = await Share.share({ message, title });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch {
    return 'dismissed';
  }
}
