import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { fonts, radius, space, text } from '@/theme/tokens';

type Props = {
  locked: boolean;
  wasEncrypted: boolean;
  onToggle: (next: boolean) => void;
};

/** Switch row that toggles AES-256 PIN encryption for a note. */
export function NoteLockToggle({ locked, wasEncrypted, onToggle }: Props) {
  const { p } = useTheme();

  return (
    <>
      <View style={[styles.lockRow, { borderColor: p.rule, backgroundColor: locked ? p.paper2 : 'transparent' }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.lockLabel, { color: p.ink }]}>Lock with PIN</Text>
          <Text style={[styles.small, { color: p.muted }]}>
            {locked
              ? 'Encrypted with AES-256 before it is saved or backed up.'
              : 'The text is stored as plain text.'}
          </Text>
        </View>
        <Switch
          value={locked}
          onValueChange={onToggle}
          trackColor={{ true: p.accent, false: p.rule }}
          thumbColor={p.surface}
          accessibilityLabel="Lock this note with your PIN"
        />
      </View>
      {wasEncrypted && !locked && (
        <Text style={[styles.small, { color: p.ink2 }]}>The lock comes off when you save.</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.card, padding: space.md },
  lockLabel: { fontFamily: fonts.bodyMedium, fontSize: text.md },
  small: { fontFamily: fonts.body, fontSize: text.sm, lineHeight: 20 },
});

