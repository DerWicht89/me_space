import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { apiFetch, type Membership, type User } from '@/lib/api';

type AuthState = {
  token: string | null;
  user: User | null;
  membership: Membership;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMembership: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);
const TOKEN_KEY = 'conscious.token';

async function loadProfile(activeToken: string) {
  const me = await apiFetch<{ user: User }>('/auth/me', { token: activeToken });
  return { user: me.user, membership: await apiFetch<{ membership: Membership }>('/memberships/my', { token: activeToken }).then((r) => r.membership) };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<Membership>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(TOKEN_KEY)
      .then(async (stored) => {
        if (!stored) return;
        const profile = await loadProfile(stored);
        if (cancelled) return;
        setToken(stored);
        setUser(profile.user);
        setMembership(profile.membership);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string) {
    const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setToken(res.token);
    setUser(res.user);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    const profile = await loadProfile(res.token);
    setMembership(profile.membership);
  }

  async function register(name: string, email: string, password: string) {
    const res = await apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: { name, email, password },
    });
    setToken(res.token);
    setUser(res.user);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    const profile = await loadProfile(res.token);
    setMembership(profile.membership);
  }

  async function logout() {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setMembership(null);
  }

  async function refreshMembership() {
    if (!token) return;
    const my = await apiFetch<{ membership: Membership }>('/memberships/my', { token });
    setMembership(my.membership);
  }

  return (
    <AuthContext.Provider
      value={{ token, user, membership, loading, login, register, logout, refreshMembership }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth muss innerhalb von AuthProvider verwendet werden');
  return ctx;
}
