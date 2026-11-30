import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatDateTime, formatPrice, type Activity } from '@/lib/api';
import { Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';

export function ActivityCard({ activity }: { activity: Activity }) {
  const theme = useTheme();

  return (
    <Pressable onPress={() => router.push(`/activity/${activity.id}`)}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedView type="backgroundElement" style={styles.emojiWrap}>
          <ThemedText style={styles.emoji}>{activity.image_emoji}</ThemedText>
        </ThemedView>
        <ThemedView type="backgroundElement" style={styles.info}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {activity.title}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {activity.venue_name} · {activity.venue_city}
          </ThemedText>
          <ThemedView type="backgroundElement" style={styles.metaRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {activity.next_session ? formatDateTime(activity.next_session) : 'Termine folgen'}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.accent }}>
              {activity.included_in_membership ? 'Inklusive' : formatPrice(activity.price_cents)}
            </ThemedText>
          </ThemedView>
        </ThemedView>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  emojiWrap: {
    width: 56,
    height: 56,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.backgroundSelected,
  },
  emoji: {
    fontSize: 28,
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
