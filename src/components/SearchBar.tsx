import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme/useTheme';
import { control, fonts, radius, space, text } from '@/theme/tokens';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
};

/** A search input tailored for the Dose design system with focus ring and clear action. */
export function SearchBar({ value, onChangeText, placeholder = 'Search...' }: Props) {
  const { p } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.ring, { borderColor: focused ? p.focus : 'transparent' }]}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: p.surface,
            borderColor: focused ? p.focus : p.rule,
          },
        ]}
      >
        <Feather name="search" size={18} color={focused ? p.accent : p.muted} style={styles.icon} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={p.muted}
          selectionColor={p.accent}
          cursorColor={p.accent}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            {
              color: p.ink,
              fontFamily: fonts.body,
            },
          ]}
          returnKeyType="search"
          clearButtonMode="never"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={placeholder}
        />
        {value.length > 0 && (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={8}
            accessibilityLabel="Clear search"
            accessibilityRole="button"
            style={styles.clearBtn}
          >
            <Feather name="x" size={16} color={p.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: 2,
    borderRadius: radius.input + 3,
    margin: -2,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: control.height,
    borderWidth: 1,
    borderRadius: radius.input,
    paddingHorizontal: space.sm,
  },
  icon: {
    marginRight: space.xs,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: text.md,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: space['2xs'],
    marginLeft: space.xs,
  },
});

