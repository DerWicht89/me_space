import { ActivityCard } from '@/components/activity-card';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { apiFetch, type Activity, type Category } from '@/lib/api';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type KindFilter = 'all' | 'course' | 'event';

export default function DiscoverScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<string>('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, query ? 350 : 0);
    return () => clearTimeout(timer);
    function load() {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (category !== 'all') params.set('category', category);
      if (kind !== 'all') params.set('kind', kind);
      if (query.trim()) params.set('q', query.trim());
      apiFetch<{ activities: Activity[] }>(`/activities?${params.toString()}`)
        .then((res) => setActivities(res.activities))
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoading(false));
    }
  }, [category, kind, query]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle">Conscious</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Bewegung, Stille und Kultur – alles an einem Ort
        </ThemedText>

        <TextInput
          style={styles.search}
          placeholder="Yoga, Lesung, Konzert …"
          placeholderTextColor="#9a9aa0"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />

        <FlatList
          horizontal
          data={[{ id: 'all', label: 'Alle', emoji: '✨' }, ...categories]}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => (
            <Chip
              label={`${item.emoji} ${item.label}`}
              active={category === item.id}
              onPress={() => setCategory(item.id)}
            />
          )}
          style={styles.chips}
        />

        <FlatList
          horizontal
          data={[
            { id: 'all' as KindFilter, label: 'Alles' },
            { id: 'course' as KindFilter, label: 'Kurse' },
            { id: 'event' as KindFilter, label: 'Events' },
          ]}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => (
            <Chip
              label={item.label}
              active={kind === item.id}
              onPress={() => setKind(item.id)}
            />
          )}
          style={styles.chips}
        />

        {error && (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        )}

        <FlatList
          data={activities}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setQuery((q) => q)} />}
          ListEmptyComponent={
            loading ? undefined : (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
                Keine Angebote gefunden. Andere Filter ausprobieren?
              </ThemedText>
            )
          }
          renderItem={({ item }) => <ActivityCard activity={item} />}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
    paddingBottom: BottomTabInset,
  },
  search: {
    borderWidth: 1,
    borderColor: '#d9d9de',
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 16,
    marginTop: Spacing.two,
  },
  chips: {
    flexGrow: 0,
  },
  error: {
    color: '#c0392b',
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
  list: {
    gap: Spacing.two,
    paddingBottom: Spacing.five,
  },
});
