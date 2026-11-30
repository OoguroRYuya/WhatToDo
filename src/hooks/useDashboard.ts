import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useUid } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  getMeta,
  getSummary,
  listNotes,
  listTodos,
  setTodoCompleted,
  type NoteListItem,
  type Summary,
  type Todo,
} from '@/lib/db';
import { getDailyQuote, type QuoteResult } from '@/lib/quotes';
import { localDate } from '@/lib/time';

export type DashboardLoad = 'loading' | 'error' | 'ready';
export type QuoteState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: QuoteResult };

const EMPTY_SUMMARY: Summary = { open: 0, dueToday: 0, done: 0, notes: 0, unsynced: 0 };

/**
 * Manages data loading, daily quote fetching, search filtering, and optimistic todo toggling
 * for the Home/Dashboard screen.
 */
export function useDashboard() {
  const db = useSQLiteContext();
  const uid = useUid();
  const toast = useToast();

  const [todos, setTodos] = useState<Todo[]>([]);
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [load, setLoad] = useState<DashboardLoad>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [quote, setQuote] = useState<QuoteState>({ status: 'loading' });

  const reload = useCallback(async () => {
    try {
      const [t, n, s, b] = await Promise.all([
        listTodos(db, uid),
        listNotes(db, uid),
        getSummary(db, uid, localDate()),
        getMeta(db, `last_backup.${uid}`),
      ]);
      setTodos(t);
      setNotes(n);
      setSummary(s);
      setLastBackup(b);
      setLoad('ready');
    } catch (e) {
      console.warn('[home] load failed', e);
      setLoad('error');
    }
  }, [db, uid]);

  const loadQuote = useCallback(
    () =>
      getDailyQuote(db).then(
        (data) => setQuote({ status: 'ready', data }),
        () => setQuote({ status: 'error' }),
      ),
    [db],
  );

  // Lists reload every time the screen regains focus (e.g. back from the editor).
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  // The quote loads once; getDailyQuote serves it from cache for the rest of the day.
  useEffect(() => {
    let live = true;
    getDailyQuote(db).then(
      (data) => live && setQuote({ status: 'ready', data }),
      () => live && setQuote({ status: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [db]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      reload(),
      quote.status === 'error' ? (setQuote({ status: 'loading' }), loadQuote()) : Promise.resolve(),
    ]);
    setRefreshing(false);
  }, [reload, quote.status, loadQuote]);

  const retryQuote = useCallback(() => {
    setQuote({ status: 'loading' });
    loadQuote();
  }, [loadQuote]);

  const onToggle = useCallback(
    async (item: Todo) => {
      const done = item.is_completed === 0;
      // Optimistic: flip the row at once, then write; put it back if the write fails.
      setTodos((list) =>
        list.map((t) => (t.id === item.id ? { ...t, is_completed: done ? 1 : 0, is_synced: 0 } : t)),
      );
      try {
        await setTodoCompleted(db, uid, item.id, done);
        const [t, s] = await Promise.all([listTodos(db, uid), getSummary(db, uid, localDate())]);
        setTodos(t);
        setSummary(s);
      } catch {
        setTodos((list) => list.map((t) => (t.id === item.id ? item : t)));
        toast('That change was not saved. Try again.', 'error');
      }
    },
    [db, uid, toast],
  );

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;

  const filteredTodos = useMemo(() => {
    if (!query) return todos;
    return todos.filter((t) => t.title.toLowerCase().includes(query));
  }, [todos, query]);

  const filteredNotes = useMemo(() => {
    if (!query) return notes;
    return notes.filter(
      (n) => n.title.toLowerCase().includes(query) || n.preview.toLowerCase().includes(query),
    );
  }, [notes, query]);

  return {
    todos,
    notes,
    filteredTodos,
    filteredNotes,
    searchQuery,
    setSearchQuery,
    isSearching,
    summary,
    lastBackup,
    load,
    refreshing,
    quote,
    reload,
    onRefresh,
    retryQuote,
    onToggle,
  };
}

