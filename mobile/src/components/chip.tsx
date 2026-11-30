import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import { Pressable, StyleSheet } from 'react-native';

const CHIP_PADDING_H = 12;
const CHIP_PADDING_V = 6;
const CHIP_GAP = 8;

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      style={[
        styles.chip,
        { backgroundColor: active ? theme.accent : theme.backgroundElement },
      ]}
      onPress={onPress}>
      <ThemedText
        type="small"
        style={{ color: active ? '#ffffff' : theme.textSecondary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: CHIP_PADDING_H,
    paddingVertical: CHIP_PADDING_V,
    borderRadius: 999,
    marginRight: CHIP_GAP,
    marginBottom: CHIP_GAP,
  },
});
