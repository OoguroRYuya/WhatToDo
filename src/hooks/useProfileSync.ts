import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAuth, useUid } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getMeta, getSummary, type Summary } from '@/lib/db';
import { backup, restore, SyncTimeoutError } from '@/lib/sync';
import { hasPin } from '@/lib/pin';
import { localDate } from '@/lib/time';

export type SyncBusy = null | 'backup' | 'restore' | 'signout';

function syncErrorMessage(e: unknown) {
  if (e instanceof SyncTimeoutError) return e.message;
  const code = (e as { code?: string })?.code;
  if (code === 'unavailable') return 'No connection to the cloud. Your data is safe on this phone; try again when online.';
  if (code === 'permission-denied') return 'The cloud refused this account. Check the Firestore rules.';
  return 'The sync did not finish. Nothing was lost; try again.';
}

/**
 * Manages account metadata, cloud backup/restore, and sign-out flows for the Profile screen.
 */
export function useProfileSync() {
  const db = useSQLiteContext();
  const uid = useUid();
  const { user, signOut } = useAuth();
  const toast = useToast();

  const [summary, setSummary] = useState<Summary | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [lastRestore, setLastRestore] = useState<string | null>(null);
  const [pinSet, setPinSet] = useState(false);
  const [busy, setBusy] = useState<SyncBusy>(null);

  const refresh = useCallback(async () => {
    const [s, b, r, pin] = await Promise.all([
      getSummary(db, uid, localDate()),
      getMeta(db, `last_backup.${uid}`),
      getMeta(db, `last_restore.${uid}`),
      hasPin(uid),
    ]);
    setSummary(s);
    setLastBackup(b);
    setLastRestore(r);
    setPinSet(pin);
  }, [db, uid]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const runBackup = async () => {
    setBusy('backup');
    try {
      const r = await backup(db, uid);
      if (r.skippedNewerInCloud > 0) {
        toast(`${r.uploaded} backed up. ${r.skippedNewerInCloud} newer in the cloud; restore to get them.`, 'info');
      } else {
        toast(r.uploaded === 0 ? 'Already backed up.' : `${r.uploaded} ${r.uploaded === 1 ? 'item' : 'items'} backed up.`, 'success');
      }
    } catch (e) {
      console.warn('[sync] backup failed', e);
      toast(syncErrorMessage(e), 'error');
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const runRestore = () => {
    Alert.alert(
      'Restore from the cloud?',
      'Items newer in the cloud replace the ones on this phone. Anything newer here is kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            setBusy('restore');
            try {
              const r = await restore(db, uid);
              const changed = r.added + r.updated + r.removed;
              toast(
                changed === 0
                  ? 'This phone already matches the cloud.'
                  : `Restored: ${r.added} added, ${r.updated} updated, ${r.removed} removed.`,
                'success',
              );
            } catch (e) {
              console.warn('[sync] restore failed', e);
              toast(syncErrorMessage(e), 'error');
            } finally {
              setBusy(null);
              refresh();
            }
          },
        },
      ],
    );
  };

  const doSignOut = async () => {
    setBusy('signout');
    try {
      await signOut();
    } catch {
      toast('Could not sign out. Try again.', 'error');
      setBusy(null);
    }
  };

  const confirmSignOut = () => {
    const pending = summary?.unsynced ?? 0;
    Alert.alert(
      'Sign out?',
      pending > 0
        ? `${pending} ${pending === 1 ? 'change has' : 'changes have'} not been backed up. They stay on this phone and come back when you sign in again.`
        : 'Your data stays on this phone and in the cloud.',
      [
        { text: 'Cancel', style: 'cancel' },
        ...(pending > 0 ? [{ text: 'Back up first', onPress: runBackup }] : []),
        { text: 'Sign out', style: 'destructive' as const, onPress: doSignOut },
      ],
    );
  };

  return {
    user,
    summary,
    lastBackup,
    lastRestore,
    pinSet,
    busy,
    runBackup,
    runRestore,
    confirmSignOut,
  };
}

