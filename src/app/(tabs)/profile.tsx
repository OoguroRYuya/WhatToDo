import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfileSync } from '@/hooks/useProfileSync';
import { stampTime } from '@/lib/time';
import { SyncStamp } from '@/components/SyncStamp';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/useTheme';
import { fonts, radius, space, text, tracking } from '@/theme/tokens';

export default function ProfileScreen() {
  const { p } = useTheme();
  const { user, summary, lastBackup, lastRestore, pinSet, busy, runBackup, runRestore, confirmSignOut } =
    useProfileSync();

  const joined = user?.metadata.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={[styles.title, { color: p.ink }]} accessibilityRole="header">
          Account
        </Text>

        <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.rule }]}>
          <Row label="Email" value={user?.email ?? 'Unknown'} />
          {joined && <Row label="Member since" value={joined} />}
          <Row label="Secret-note PIN" value={pinSet ? 'Set on this phone' : 'Not set yet'} />
        </View>

        <Text style={[styles.section, { color: p.ink }]} accessibilityRole="header">
          Cloud backup
        </Text>
        <View style={[styles.tray, { backgroundColor: p.trayMint }]}>
          <SyncStamp unsynced={summary?.unsynced ?? 0} lastBackup={lastBackup} size="lg" />
          <Text style={[styles.body, { color: p.ink2 }]}>
            Everything is saved on this phone first and works offline. Back up to keep a copy in your account, and
            restore to bring it onto another phone.
          </Text>
          {lastRestore && (
            <Text style={[styles.mono, { color: p.ink2 }]}>Last restore {stampTime(lastRestore)}</Text>
          )}
          <View style={styles.actions}>
            <Button
              label="Back up now"
              icon="upload-cloud"
              onPress={runBackup}
              loading={busy === 'backup'}
              disabled={!!busy}
            />
            <Button
              label="Restore from cloud"
              icon="download-cloud"
              variant="secondary"
              onPress={runRestore}
              loading={busy === 'restore'}
              disabled={!!busy}
            />
          </View>
        </View>

        <Button
          label="Sign out"
          variant="quiet"
          icon="log-out"
          onPress={confirmSignOut}
          loading={busy === 'signout'}
          disabled={!!busy}
          style={{ alignSelf: 'flex-start', marginTop: space.md }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { p } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: p.rule }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.rowLabel, { color: p.muted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: p.ink }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.md, gap: space.md, paddingBottom: space['2xl'], maxWidth: 720, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.display, fontSize: text.display, letterSpacing: tracking(text.display), marginTop: space.md },
  section: { fontFamily: fonts.display, fontSize: text.lg, letterSpacing: tracking(text.lg), marginTop: space.sm },
  card: { borderRadius: radius.card, borderWidth: 1, paddingHorizontal: space.md },
  row: { paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  rowLabel: { fontFamily: fonts.bodyMedium, fontSize: text.sm },
  rowValue: { fontFamily: fonts.body, fontSize: text.md },
  tray: { borderRadius: radius.card, padding: space.lg, gap: space.md },
  body: { fontFamily: fonts.body, fontSize: text.md, lineHeight: 24 },
  mono: { fontFamily: fonts.mono, fontSize: text.sm },
  actions: { gap: space.sm },
});
