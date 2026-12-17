import { computed, ref } from 'vue';
import api from '../api/axios';
import type { User } from '../types';

const TOKEN_KEY = 'flashlearn_token';
const USER_KEY = 'flashlearn_user';

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

const user = ref<User | null>(readStoredUser());
const token = ref<string | null>(localStorage.getItem(TOKEN_KEY));

function persistAuth(newToken: string, newUser: User): void {
  token.value = newToken;
  user.value = newUser;
  localStorage.setItem(TOKEN_KEY, newToken);
  localStorage.setItem(USER_KEY, JSON.stringify(newUser));
}

export function useAuth() {
  const isAuthenticated = computed(() => Boolean(token.value));

  async function login(email: string, password: string): Promise<User> {
    const res = await api.post<{ token: string; user: User }>('/auth/login', {
      email,
      password,
    });
    persistAuth(res.data.token, res.data.user);
    return res.data.user;
  }

  async function register(username: string, email: string, password: string): Promise<User> {
    const res = await api.post<{ token: string; user: User }>('/auth/register', {
      username,
      email,
      password,
    });
    persistAuth(res.data.token, res.data.user);
    return res.data.user;
  }

  async function fetchMe(): Promise<User | null> {
    if (!token.value) return null;
    const res = await api.get<{ user: User }>('/auth/me');
    user.value = res.data.user;
    localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
    return res.data.user;
  }

  async function updateDailyGoal(dailyGoal: number): Promise<User> {
    const res = await api.put<{ user: User }>('/auth/goal', { daily_goal: dailyGoal });
    user.value = res.data.user;
    localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
    return res.data.user;
  }

  function patchUserStats(partial: Partial<User>): void {
    if (!user.value) return;
    user.value = { ...user.value, ...partial };
    localStorage.setItem(USER_KEY, JSON.stringify(user.value));
  }

  function logout(): void {
    token.value = null;
    user.value = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  return {
    user,
    token,
    isAuthenticated,
    login,
    register,
    fetchMe,
    updateDailyGoal,
    patchUserStats,
    logout,
  };
}
