import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/useTheme';
import { fonts, radius, space, text } from '@/theme/tokens';

type Props = {
  title: string;
  onUnlock: () => void;
};

/** Placeholder card shown before an encrypted note is unlocked with a PIN. */
export function LockedNoteView({ title, onUnlock }: Props) {
  const { p } = useTheme();

  return (
    <View style={[styles.pad, { gap: space.md }]}>
      <View style={[styles.lockTray, { backgroundColor: p.trayMint }]}>
        <Feather name="lock" size={22} color={p.accentDeep} />
        <Text style={[styles.lockTitle, { color: p.ink }]}>{title}</Text>
        <Text style={[styles.body, { color: p.ink2 }]}>
          This note is encrypted. Enter your PIN to read or change it.
        </Text>
      </View>
      <Button label="Enter PIN" icon="unlock" onPress={onUnlock} />
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  lockTray: { borderRadius: radius.card, padding: space.lg, gap: space.sm },
  lockTitle: { fontFamily: fonts.bodyMedium, fontSize: text.lg },
  body: { fontFamily: fonts.body, fontSize: text.md, lineHeight: 24 },
});

