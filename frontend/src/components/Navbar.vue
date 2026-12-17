<script setup lang="ts">
import { useRouter } from 'vue-router';
import {
  Flame,
  GraduationCap,
  LogOut,
  Moon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-vue-next';
import { useAuth } from '../composables/useAuth';
import { useTheme } from '../composables/useTheme';
import { useSound } from '../utils/sound';

const router = useRouter();
const { user, logout } = useAuth();
const { isDark, toggleTheme } = useTheme();
const { soundEnabled, toggleSound } = useSound();

function handleLogout(): void {
  logout();
  void router.push('/login');
}
</script>

<template>
  <header
    class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85"
  >
    <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
      <router-link
        to="/dashboard"
        class="flex items-center gap-2.5 text-slate-900 transition hover:opacity-90 dark:text-white"
      >
        <div
          class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25"
        >
          <GraduationCap class="h-5 w-5" />
        </div>
        <div>
          <span class="text-lg font-extrabold tracking-tight">FlashLearn</span>
          <span
            class="ml-2 hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 sm:inline-block dark:bg-indigo-950/70 dark:text-indigo-300"
          >
            Thông minh SM-2
          </span>
        </div>
      </router-link>

      <div class="flex items-center gap-2 sm:gap-3">
        <div
          v-if="user"
          class="hidden items-center gap-2 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 sm:flex dark:border-amber-800/50 dark:bg-amber-950/50 dark:text-amber-300"
          title="Chuỗi ngày học liên tiếp"
        >
          <Flame class="h-4 w-4 text-orange-500" />
          <span>{{ user.streak_count }} ngày</span>
        </div>

        <div
          v-if="user"
          class="hidden items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 md:flex dark:border-indigo-800/50 dark:bg-indigo-950/50 dark:text-indigo-300"
        >
          <Sparkles class="h-3.5 w-3.5 text-indigo-500" />
          <span>Cấp {{ user.level }} · {{ user.xp }} điểm XP</span>
        </div>

        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          :title="soundEnabled ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'"
          @click="toggleSound"
        >
          <Volume2 v-if="soundEnabled" class="h-4 w-4 text-indigo-500" />
          <VolumeX v-else class="h-4 w-4 text-slate-400" />
        </button>

        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          :title="isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" class="h-4 w-4 text-amber-400" />
          <Moon v-else class="h-4 w-4 text-slate-700" />
        </button>

        <button
          v-if="user"
          type="button"
          class="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
          @click="handleLogout"
        >
          <LogOut class="h-3.5 w-3.5" />
          <span class="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>
    </div>
  </header>
</template>
