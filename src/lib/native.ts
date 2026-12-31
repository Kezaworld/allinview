import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';

/** True only inside the native iOS build. The web build always takes the fallback path. */
export const isNative = Capacitor.isNativePlatform();

/** On-device key/value storage: Capacitor Preferences on iOS, localStorage on the web. */
export async function storageGet(key: string): Promise<string | null> {
  if (isNative) {
    try {
      const { value } = await Preferences.get({ key });
      return value;
    } catch {
      // Fall through to the web fallback rather than losing the user's data.
    }
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function storageSet(key: string, value: string): Promise<void> {
  if (isNative) {
    try {
      await Preferences.set({ key, value });
      return;
    } catch {
      // Fall through to the web fallback.
    }
  }
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable (e.g. private mode): the caller still keeps the in-memory draft.
  }
}

export async function storageRemove(key: string): Promise<void> {
  if (isNative) {
    try {
      await Preferences.remove({ key });
      return;
    } catch {
      // Fall through to the web fallback.
    }
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to do.
  }
}

/**
 * Reminder permission + one local notification 24 hours out.
 * iOS: Capacitor LocalNotifications (native, scheduled on-device).
 * Web: the browser Notification permission; the reminder itself stays in-app.
 * Returns a human-readable status for the notice line; never throws.
 */
export const REMINDER_ID = 1;

export interface ReminderResult {
  message: string;
  scheduled: boolean;
}

export async function requestReminder(title: string, body: string): Promise<ReminderResult> {
  if (isNative) {
    try {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return { message: 'Notification permission: not granted.', scheduled: false };
      const at = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await LocalNotifications.schedule({
        notifications: [{ title, body, id: REMINDER_ID, schedule: { at } }],
      });
      return {
        message: 'Reminder scheduled on this device (native local notification, 24 hours out).',
        scheduled: true,
      };
    } catch (e) {
      return {
        message: `Could not schedule a native reminder: ${e instanceof Error ? e.message : 'unknown error'}`,
        scheduled: false,
      };
    }
  }
  if (!('Notification' in window)) {
    return {
      message: 'Reminders in this build are in-app lists. Native local notifications come with the iOS build.',
      scheduled: false,
    };
  }
  const result = await Notification.requestPermission();
  return {
    message: `Notification permission: ${result}. On the web, reminders stay in-app; native reminders come with the iOS build.`,
    scheduled: false,
  };
}

/** True when the AllinView reminder is still waiting to fire on this device. */
export async function hasScheduledReminder(): Promise<boolean> {
  if (!isNative) return false;
  try {
    const pending = await LocalNotifications.getPending();
    return pending.notifications.some((n) => n.id === REMINDER_ID);
  } catch {
    return false;
  }
}

/** Cancel the scheduled reminder so it never fires. Returns a status line; never throws. */
export async function cancelReminder(): Promise<ReminderResult> {
  if (!isNative) {
    return { message: 'No reminder is scheduled in this build.', scheduled: false };
  }
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] });
    const stillScheduled = await hasScheduledReminder();
    if (stillScheduled) {
      return { message: 'Could not remove the reminder. Please try again.', scheduled: true };
    }
    return { message: 'Reminder removed. You will not get that notification.', scheduled: false };
  } catch (e) {
    return {
      message: `Could not remove the reminder: ${e instanceof Error ? e.message : 'unknown error'}`,
      scheduled: await hasScheduledReminder(),
    };
  }
}
