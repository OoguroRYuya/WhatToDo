import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, localDate } from '@/lib/time';
import { useTheme } from '@/theme/useTheme';
import { fonts, radius, space, text } from '@/theme/tokens';

type Props = {
  due: string;
  onSelect: (date: string) => void;
};

/** Shortcut chips for common todo due dates. */
export function DueDateChips({ due, onSelect }: Props) {
  return (
    <View style={styles.chips}>
      <Chip label="Today" selected={due === localDate()} onPress={() => onSelect(localDate())} />
      <Chip label="Tomorrow" selected={due === addDays(1)} onPress={() => onSelect(addDays(1))} />
      <Chip label="Next week" selected={due === addDays(7)} onPress={() => onSelect(addDays(7))} />
      {!!due && <Chip label="No date" selected={false} onPress={() => onSelect('')} />}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? p.accentSoft : p.surface,
          borderColor: selected ? p.accent : p.rule,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? p.accentDeep : p.ink2 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: -space.xs, marginBottom: space.sm },
  chip: { minHeight: 36, paddingHorizontal: space.sm, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: text.sm },
});

