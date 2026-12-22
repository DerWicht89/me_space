import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { apiFetch, formatPrice, type Plan } from '@/lib/api';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProfileScreen() {
  const { token, user, membership, login, register, logout, refreshMembership } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    apiFetch<{ plans: Plan[] }>('/memberships/plans')
      .then((res) => setPlans(res.plans))
      .catch(() => undefined);
  }, []);

  async function submit() {
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      setPassword('');
    } catch (err) {
      Alert.alert('Fehler', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function subscribe(planId: number) {
    if (!token) {
      Alert.alert('Anmelden', 'Melde dich an, um eine Mitgliedschaft abzuschließen.');
      return;
    }
    try {
      await apiFetch('/memberships/subscribe', { method: 'POST', body: { planId }, token });
      await refreshMembership();
      Alert.alert('Willkommen!', 'Deine Mitgliedschaft ist aktiv.');
    } catch (err) {
      Alert.alert('Fehler', (err as Error).message);
    }
  }

  async function cancelMembership() {
    if (!token) return;
    Alert.alert('Mitgliedschaft beenden', 'Wirklich kündigen?', [
      { text: 'Abbrechen' },
      {
        text: 'Kündigen',
        style: 'destructive',
        onPress: () => {
          apiFetch('/memberships/cancel', { method: 'POST', body: {}, token })
            .then(refreshMembership)
            .catch((err: Error) => Alert.alert('Fehler', err.message));
        },
      },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <ThemedText type="subtitle">Profil</ThemedText>

          {!token ? (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="h2">{mode === 'login' ? 'Anmelden' : 'Registrieren'}</ThemedText>
              {mode === 'register' && (
                <TextInput
                  style={styles.input}
                  placeholder="Name"
                  placeholderTextColor="#9a9aa0"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              )}
              <TextInput
                style={styles.input}
                placeholder="E-Mail"
                placeholderTextColor="#9a9aa0"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                style={styles.input}
                placeholder="Passwort (mind. 8 Zeichen)"
                placeholderTextColor="#9a9aa0"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              <Pressable style={styles.primaryButton} onPress={submit} disabled={busy}>
                <ThemedText type="smallBold" style={styles.primaryButtonText}>
                  {busy ? 'Bitte warten …' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
                </ThemedText>
              </Pressable>
              <Pressable
                onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
                hitSlop={8}>
                <ThemedText type="small" themeColor="textSecondary">
                  {mode === 'login'
                    ? 'Noch kein Konto? Jetzt registrieren'
                    : 'Schon registriert? Zum Login'}
                </ThemedText>
              </Pressable>
              <ThemedText type="code">Demo: demo@conscious.app / conscious123</ThemedText>
            </ThemedView>
          ) : (
            <>
              <ThemedView type="backgroundElement" style={styles.card}>
                <ThemedText type="h2">Hallo, {user?.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {user?.email}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {membership
                    ? `Mitgliedschaft: ${membership.plan_name} (aktiv bis ${new Date(
                        membership.renews_at,
                      ).toLocaleDateString('de-DE')})`
                    : 'Keine aktive Mitgliedschaft'}
                </ThemedText>
                <Pressable onPress={logout} hitSlop={8}>
                  <ThemedText type="small" style={styles.logout}>
                    Abmelden
                  </ThemedText>
                </Pressable>
              </ThemedView>

              {membership && (
                <Pressable style={styles.secondaryButton} onPress={cancelMembership}>
                  <ThemedText type="small" style={styles.logout}>
                    Mitgliedschaft kündigen
                  </ThemedText>
                </Pressable>
              )}
            </>
          )}

          <ThemedText type="h2">Mitgliedschaften</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Ein Abo für Bewegungskurse und Kultur – wie ein Studio-Verbund für Achtsamkeit.
          </ThemedText>
          {plans.map((plan) => (
            <ThemedView key={plan.id} type="backgroundElement" style={styles.card}>
              <ThemedView type="backgroundElement" style={styles.planHeader}>
                <ThemedText type="smallBold">{plan.name}</ThemedText>
                <ThemedText type="smallBold">{formatPrice(plan.price_cents)} / Monat</ThemedText>
              </ThemedView>
              <ThemedText type="small" themeColor="textSecondary">
                {plan.description}
              </ThemedText>
              {plan.features.map((f) => (
                <ThemedText key={f} type="small">
                  ✓ {f}
                </ThemedText>
              ))}
              <Pressable
                style={[
                  styles.primaryButton,
                  membership?.plan_name === plan.name && { backgroundColor: '#cccccc' },
                ]}
                disabled={membership?.plan_name === plan.name}
                onPress={() => subscribe(plan.id)}>
                <ThemedText type="smallBold" style={styles.primaryButtonText}>
                  {membership?.plan_name === plan.name ? 'Aktueller Tarif' : 'Diesen Tarif wählen'}
                </ThemedText>
              </Pressable>
            </ThemedView>
          ))}
        </ScrollView>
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
    paddingBottom: BottomTabInset,
  },
  scroll: {
    gap: Spacing.three,
    paddingBottom: Spacing.five,
  },
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d9d9de',
    borderRadius: Spacing.two + 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 16,
  },
  primaryButton: {
    backgroundColor: '#3E7C6F',
    borderRadius: Spacing.three,
    alignItems: 'center',
    paddingVertical: Spacing.three - 2,
  },
  primaryButtonText: {
    color: '#ffffff',
  },
  secondaryButton: {
    alignSelf: 'flex-start',
  },
  logout: {
    color: '#c0392b',
  },
});
