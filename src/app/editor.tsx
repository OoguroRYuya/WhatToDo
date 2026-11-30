import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LIMITS } from '@/lib/validation';
import { useEditor, type EditorKind } from '@/hooks/useEditor';
import { TextField } from '@/components/TextField';
import { Button } from '@/components/Button';
import { PinSheet } from '@/components/PinSheet';
import { ErrorState } from '@/components/States';
import { DueDateChips } from '@/components/editor/DueDateChips';
import { NoteLockToggle } from '@/components/editor/NoteLockToggle';
import { LockedNoteView } from '@/components/editor/LockedNoteView';
import { useTheme } from '@/theme/useTheme';
import { control, space } from '@/theme/tokens';

export default function EditorScreen() {
  const { p } = useTheme();
  const params = useLocalSearchParams<{ kind?: string; id?: string }>();
  const kind: EditorKind = params.kind === 'note' ? 'note' : 'todo';

  const {
    isNew,
    phase,
    title,
    setTitle,
    due,
    setDue,
    content,
    setContent,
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
  } = useEditor(kind, params.id);

  const heading = `${isNew ? 'New' : 'Edit'} ${kind === 'todo' ? 'to-do' : 'note'}`;

  return (
    <>
      <Stack.Screen
        options={{
          title: heading,
          headerRight:
            isNew || (phase !== 'editing' && phase !== 'locked')
              ? undefined
              : () => (
                  <Pressable
                    onPress={confirmDelete}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete this ${kind === 'todo' ? 'to-do' : 'note'}`}
                    hitSlop={12}
                    style={styles.headerBtn}
                  >
                    <Feather name="trash-2" size={20} color={p.ink2} />
                  </Pressable>
                ),
        }}
      />

      {phase === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator color={p.accent} />
        </View>
      )}

      {phase === 'missing' && (
        <View style={styles.pad}>
          <ErrorState
            title="Not found"
            body="This item was deleted or belongs to another account."
            onRetry={leave}
          />
        </View>
      )}

      {phase === 'locked' && (
        <LockedNoteView
          title={title}
          onUnlock={() => setPinIntent({ mode: 'unlock', purpose: 'open' })}
        />
      )}

      {phase === 'editing' && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
          keyboardVerticalOffset={90}
        >
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <TextField
              ref={titleRef}
              label="Title"
              value={title}
              onChangeText={setTitle}
              maxLength={LIMITS.title + 20}
              autoFocus={isNew}
              returnKeyType={kind === 'todo' ? 'next' : 'default'}
              onSubmitEditing={() =>
                kind === 'todo' ? dueRef.current?.focus() : contentRef.current?.focus()
              }
              error={errors.title}
            />

            {kind === 'todo' && (
              <View style={{ gap: space.xs }}>
                <TextField
                  ref={dueRef}
                  label="Due date"
                  value={due}
                  onChangeText={setDue}
                  placeholder="YYYY-MM-DD"
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                  mono
                  error={errors.due}
                  hint="Optional"
                />
                <DueDateChips due={due} onSelect={setDue} />
              </View>
            )}

            {kind === 'note' && (
              <>
                <TextField
                  ref={contentRef}
                  label="Note"
                  value={content}
                  onChangeText={setContent}
                  multiline
                  error={errors.content}
                />
                <NoteLockToggle
                  locked={locked}
                  wasEncrypted={wasEncrypted}
                  onToggle={onToggleLock}
                />
              </>
            )}

            <Button
              label={locked && kind === 'note' ? 'Encrypt and save' : 'Save'}
              onPress={save}
              loading={saving}
              style={{ marginTop: space.sm }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      <PinSheet
        visible={!!pinIntent}
        mode={pinIntent?.mode ?? 'unlock'}
        onSubmit={handlePin}
        onCancel={() => setPinIntent(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pad: { padding: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  form: { padding: space.md, gap: space.xs, paddingBottom: space['2xl'], maxWidth: 720, width: '100%', alignSelf: 'center' },
  headerBtn: { width: control.hit, height: control.hit, alignItems: 'center', justifyContent: 'center' },
});
