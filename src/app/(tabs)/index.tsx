import { useCallback } from 'react';
import { FlatList, Platform, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useDashboard } from '@/hooks/useDashboard';
import { QuoteCard } from '@/components/QuoteCard';
import { SearchBar } from '@/components/SearchBar';
import { Segmented } from '@/components/Segmented';
import { SyncStamp } from '@/components/SyncStamp';
import { NoteRow, TodoRow } from '@/components/Rows';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/States';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/useTheme';
import { fonts, space, text, tracking } from '@/theme/tokens';

type Tab = 'todos' | 'notes';

export default function HomeScreen() {
  const { p } = useTheme();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = params.tab === 'notes' ? 'notes' : 'todos';
  const setTab = (t: Tab) => router.setParams({ tab: t });

  const {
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
  } = useDashboard();

  const openTodo = useCallback((id: string) => router.push({ pathname: '/editor', params: { kind: 'todo', id } }), []);
  const openNote = useCallback((id: string) => router.push({ pathname: '/editor', params: { kind: 'note', id } }), []);
  const create = () => router.push({ pathname: '/editor', params: { kind: tab === 'todos' ? 'todo' : 'note' } });

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.date, { color: p.muted }]}>{today}</Text>
          <Text style={[styles.title, { color: p.ink }]} accessibilityRole="header">
            Today
          </Text>
        </View>
        <SyncStamp unsynced={summary.unsynced} lastBackup={lastBackup} />
      </View>

      <QuoteCard state={quote} onRetry={retryQuote} />

      <View style={styles.figures} accessibilityRole="summary">
        <Figure value={summary.open} label="open" />
        <Figure value={summary.dueToday} label="due by today" />
        <Figure value={summary.done} label="done" />
      </View>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'todos', label: 'To-do', count: isSearching ? filteredTodos.length : todos.length },
          { value: 'notes', label: 'Notes', count: isSearching ? filteredNotes.length : notes.length },
        ]}
      />

      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={tab === 'todos' ? 'Search to-dos...' : 'Search notes...'}
      />
    </View>
  );

  const empty =
    load === 'loading' ? (
      <ListSkeleton />
    ) : load === 'error' ? (
      <ErrorState
        title="Your lists did not load"
        body="The local database did not answer. Pull down to try again."
        onRetry={reload}
      />
    ) : isSearching ? (
      <EmptyState
        title="No matches found"
        body={`No ${tab === 'todos' ? 'to-dos' : 'notes'} matching "${searchQuery.trim()}".`}
        action="Clear search"
        actionIcon="x"
        onAction={() => setSearchQuery('')}
      />
    ) : tab === 'todos' ? (
      <EmptyState
        title="Nothing to do yet"
        body="Add the first thing you want to get done today."
        action="New to-do"
        onAction={create}
      />
    ) : (
      <EmptyState
        title="No notes yet"
        body="Write something down. Lock it with a PIN if it is private."
        action="New note"
        onAction={create}
      />
    );

  const listProps = {
    ListHeaderComponent: header,
    ListEmptyComponent: empty,
    contentContainerStyle: styles.list,
    refreshControl: (
      <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={p.accent} colors={[p.accent]} />
    ),
    // Lazy rendering (requirement 3.6): render a screenful first and keep a small window mounted.
    initialNumToRender: 10,
    maxToRenderPerBatch: 10,
    windowSize: 5,
    removeClippedSubviews: Platform.OS === 'android',
    keyboardShouldPersistTaps: 'handled' as const,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }} edges={['top']}>
      {tab === 'todos' ? (
        <FlatList
          data={load === 'ready' ? filteredTodos : []}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => <TodoRow item={item} onToggle={onToggle} onOpen={openTodo} />}
          {...listProps}
        />
      ) : (
        <FlatList
          data={load === 'ready' ? filteredNotes : []}
          keyExtractor={(n) => n.id}
          renderItem={({ item }) => <NoteRow item={item} onOpen={openNote} />}
          {...listProps}
        />
      )}
      <View style={styles.fabWrap} pointerEvents="box-none">
        <Button label={tab === 'todos' ? 'New to-do' : 'New note'} icon="plus" onPress={create} />
      </View>
    </SafeAreaView>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  const { p } = useTheme();
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.figureValue, { color: p.ink }]}>{value}</Text>
      <Text style={[styles.figureLabel, { color: p.muted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.md, paddingBottom: 120, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: space.md, paddingTop: space.md, paddingBottom: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  date: { fontFamily: fonts.body, fontSize: text.sm },
  title: { fontFamily: fonts.display, fontSize: text.display, letterSpacing: tracking(text.display), lineHeight: text.display * 1.1 },
  figures: { flexDirection: 'row', gap: space.lg, paddingVertical: space.xs },
  figure: { gap: 2 },
  figureValue: { fontFamily: fonts.display, fontSize: text.xl, fontVariant: ['tabular-nums'], letterSpacing: tracking(text.xl) },
  figureLabel: { fontFamily: fonts.body, fontSize: text.sm },
  fabWrap: { position: 'absolute', right: space.md, bottom: space.md },
});
