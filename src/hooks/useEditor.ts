import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, type TextInputInstance } from 'react-native';
import { router, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useUid } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  createNote,
  createTodo,
  deleteNote,
  deleteTodo,
  getNote,
  getTodo,
  updateNote,
  updateTodo,
} from '@/lib/db';
import { decryptNote, encryptNote, WrongPinError } from '@/lib/crypto';
import { adoptPin, hasPin, pinLockoutSeconds, recordPinFailure, recordPinSuccess, setPin, verifyPin } from '@/lib/pin';
import { checkContent, checkDueDate, checkTitle, sanitizeLine, sanitizeText } from '@/lib/validation';

export type EditorKind = 'todo' | 'note';
export type EditorPhase = 'loading' | 'missing' | 'locked' | 'editing';
export type PinIntent = null | { mode: 'unlock' | 'create'; purpose: 'open' | 'lock' };

/**
 * Manages state, persistence, PIN encryption, and navigation guards for the Todo/Note editor.
 */
export function useEditor(kind: EditorKind, id?: string) {
  const db = useSQLiteContext();
  const uid = useUid();
  const toast = useToast();
  const isNew = !id;

  const [phase, setPhase] = useState<EditorPhase>(isNew ? 'editing' : 'loading');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [content, setContent] = useState('');
  const [locked, setLocked] = useState(false);
  const [wasEncrypted, setWasEncrypted] = useState(false);
  const [cipher, setCipher] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ title?: string; due?: string; content?: string }>({});
  const [saving, setSaving] = useState(false);
  const [pinIntent, setPinIntent] = useState<PinIntent>(null);

  /** The PIN that opened or locked this note, held only while the editor is open. */
  const pinRef = useRef<string | null>(null);
  const [dirty, setDirty] = useState(false);
  /** Set after save, delete, or discard: lifts the unsaved-changes guard, then goes back. */
  const [exiting, setExiting] = useState(false);

  const titleRef = useRef<TextInputInstance>(null);
  const dueRef = useRef<TextInputInstance>(null);
  const contentRef = useRef<TextInputInstance>(null);

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setDirty(true);
    setter(v);
  };

  useEffect(() => {
    if (isNew) return;
    (async () => {
      try {
        if (kind === 'todo') {
          const t = await getTodo(db, uid, id);
          if (!t) return setPhase('missing');
          setTitle(t.title);
          setDue(t.due_date ?? '');
          setPhase('editing');
        } else {
          const n = await getNote(db, uid, id);
          if (!n) return setPhase('missing');
          setTitle(n.title);
          if (n.is_encrypted) {
            setCipher(n.content);
            setLocked(true);
            setWasEncrypted(true);
            setPhase('locked');
            setPinIntent({ mode: 'unlock', purpose: 'open' });
          } else {
            setContent(n.content);
            setPhase('editing');
          }
        }
      } catch (e) {
        console.warn('[editor] load failed', e);
        setPhase('missing');
      }
    })();
  }, [db, uid, id, kind, isNew]);

  // Unsaved changes guard: setting exiting=true lifts the guard before navigating back,
  // avoiding an infinite Alert loop on Discard.
  usePreventRemove(dirty && !exiting, () => {
    Alert.alert('Discard changes?', 'What you typed here has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setExiting(true) },
    ]);
  });

  useEffect(() => {
    if (exiting) router.back();
  }, [exiting]);

  const leave = () => setExiting(true);

  const handlePin = useCallback(
    async (pin: string) => {
      if (!pinIntent) return;
      if (pinLockoutSeconds() > 0) throw new Error(`Too many tries. Wait ${pinLockoutSeconds()} seconds.`);

      if (pinIntent.mode === 'create') {
        await setPin(uid, pin);
        pinRef.current = pin;
        setDirty(true);
        setLocked(true);
        setPinIntent(null);
        toast('PIN set. This note will be encrypted when you save.', 'success');
        return;
      }

      const verdict = await verifyPin(uid, pin);

      if (pinIntent.purpose === 'open' && cipher) {
        // The note's own MAC is the authority, not the phone's verifier: a note restored from the
        // cloud may have been locked under an older PIN than the one this phone knows.
        try {
          const plain = await decryptNote(cipher, pin);
          if (verdict === 'unset') await adoptPin(uid, pin);
          recordPinSuccess();
          pinRef.current = pin;
          setContent(plain);
          setPhase('editing');
          setPinIntent(null);
        } catch (e) {
          if (e instanceof WrongPinError) {
            recordPinFailure();
            throw new Error(
              verdict === true
                ? 'This note was locked with a different PIN, perhaps an older one or one from another phone.'
                : 'That PIN is not right.',
            );
          }
          throw e;
        }
      } else {
        // Locking a note: only the PIN this phone knows is accepted, so a typo cannot lock it away.
        if (verdict !== true) {
          recordPinFailure();
          throw new Error('That PIN is not right.');
        }
        recordPinSuccess();
        pinRef.current = pin;
        setDirty(true);
        setLocked(true);
        setPinIntent(null);
      }
    },
    [pinIntent, cipher, uid, toast],
  );

  const onToggleLock = async (next: boolean) => {
    if (next) {
      if (pinRef.current) {
        setDirty(true);
        return setLocked(true);
      }
      setPinIntent({ mode: (await hasPin(uid)) ? 'unlock' : 'create', purpose: 'lock' });
    } else {
      Alert.alert('Remove the lock?', 'The note will be saved as plain text on this phone and in the cloud.', [
        { text: 'Keep it locked', style: 'cancel' },
        {
          text: 'Remove lock',
          onPress: () => {
            setDirty(true);
            setLocked(false);
          },
        },
      ]);
    }
  };

  const save = async () => {
    const t = checkTitle(title);
    const d = kind === 'todo' ? checkDueDate(due) : { ok: true as const };
    const c = kind === 'note' ? checkContent(content) : { ok: true as const };
    const next = {
      title: t.ok ? undefined : t.message,
      due: d.ok ? undefined : d.message,
      content: c.ok ? undefined : c.message,
    };
    setErrors(next);
    if (next.title) return titleRef.current?.focus();
    if (next.due) return dueRef.current?.focus();
    if (next.content) return contentRef.current?.focus();

    setSaving(true);
    try {
      const cleanTitle = sanitizeLine(title);
      if (kind === 'todo') {
        const input = { title: cleanTitle, due_date: due.trim() || null };
        if (isNew) await createTodo(db, uid, input);
        else await updateTodo(db, uid, id, input);
      } else {
        const plain = sanitizeText(content);
        if (locked && !pinRef.current) throw new Error('Unlock the note before saving.');
        const body = locked ? await encryptNote(plain, pinRef.current!) : plain;
        const input = { title: cleanTitle, content: body, is_encrypted: locked };
        if (isNew) await createNote(db, uid, input);
        else await updateNote(db, uid, id, input);
      }
      toast(isNew ? 'Saved on this phone.' : 'Changes saved.', 'success');
      leave();
    } catch (e) {
      console.warn('[editor] save failed', e);
      toast((e as Error).message || 'Not saved. Try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      kind === 'todo' ? 'Delete this to-do?' : 'Delete this note?',
      'It will also be removed from the cloud at the next backup.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (kind === 'todo') await deleteTodo(db, uid, id!);
              else await deleteNote(db, uid, id!);
              toast('Deleted.', 'info');
              leave();
            } catch {
              toast('Not deleted. Try again.', 'error');
            }
          },
        },
      ],
    );
  };

  return {
    isNew,
    phase,
    title,
    setTitle: touch(setTitle),
    due,
    setDue: touch(setDue),
    content,
    setContent: touch(setContent),
    locked,
    wasEncrypted,
    errors,
    saving,
    pinIntent,
    setPinIntent,
    titleRef,
    dueRef,
    contentRef,
    leave,
    handlePin,
    onToggleLock,
    save,
    confirmDelete,
  };
}
