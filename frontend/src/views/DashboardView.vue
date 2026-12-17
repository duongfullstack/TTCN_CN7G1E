<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Flame,
  FolderPlus,
  Layers,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-vue-next';
import api from '../api/axios';
import { useAuth } from '../composables/useAuth';
import { useConfirm } from '../composables/useConfirm';
import { useToast } from '../composables/useToast';
import type { Deck, HeatmapDay, StatsOverview } from '../types';
import { formatDateVi } from '../utils/date';
import { extractApiErrorMessage } from '../utils/error';

const { user, updateDailyGoal, patchUserStats } = useAuth();
const { confirmAction } = useConfirm();
const { showToast } = useToast();

const stats = ref<StatsOverview | null>(null);
const decks = ref<Deck[]>([]);
const loading = ref(true);
const savingGoal = ref(false);

const showDeckModal = ref(false);
const editingDeck = ref<Deck | null>(null);
const deckSaving = ref(false);
const deckForm = reactive({
  title: '',
  description: '',
  category: 'Tiếng Anh',
  accent_color: '#6366f1',
});

const GOAL_OPTIONS = [10, 15, 20, 30];
const ACCENT_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];

const goalProgress = computed(() => {
  const reviewed = stats.value?.today_reviewed ?? 0;
  const goal = stats.value?.daily_goal ?? 15;
  return Math.min(100, Math.round((reviewed / Math.max(goal, 1)) * 100));
});

const ringCircumference = 2 * Math.PI * 36;
const ringOffset = computed(() => {
  return ringCircumference - (goalProgress.value / 100) * ringCircumference;
});

const xpInCurrentLevel = computed(() => (stats.value?.xp ?? 0) % 100);

const heatmapColumns = computed(() => {
  const days = stats.value?.heatmap ?? [];
  const cols: HeatmapDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    cols.push(days.slice(i, i + 7));
  }
  return cols;
});

function getHeatmapCellClass(count: number): string {
  if (count <= 0) return 'bg-slate-100 dark:bg-slate-800/90';
  if (count <= 5) return 'bg-emerald-200 dark:bg-emerald-900/70';
  if (count <= 12) return 'bg-emerald-400 dark:bg-emerald-700';
  if (count <= 18) return 'bg-emerald-500 dark:bg-emerald-500';
  return 'bg-emerald-600 dark:bg-emerald-400';
}

async function fetchDashboardData(): Promise<void> {
  loading.value = true;
  try {
    const [statsRes, decksRes] = await Promise.all([
      api.get<StatsOverview>('/stats/overview'),
      api.get<{ decks: Deck[] }>('/decks'),
    ]);
    stats.value = statsRes.data;
    decks.value = decksRes.data.decks;
    patchUserStats({
      xp: statsRes.data.xp,
      level: statsRes.data.level,
      level_title: statsRes.data.level_title,
      streak_count: statsRes.data.streak_count,
      daily_goal: statsRes.data.daily_goal,
      today_reviewed: statsRes.data.today_reviewed,
    });
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể tải dữ liệu bảng điều khiển.'), 'error');
  } finally {
    loading.value = false;
  }
}

async function handleSelectGoal(goal: number): Promise<void> {
  if (savingGoal.value) return;
  savingGoal.value = true;
  try {
    const updated = await updateDailyGoal(goal);
    if (stats.value) {
      stats.value.daily_goal = updated.daily_goal;
    }
    showToast(`Đã cập nhật mục tiêu ngày thành ${goal} thẻ.`, 'success');
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể cập nhật mục tiêu ngày.'), 'error');
  } finally {
    savingGoal.value = false;
  }
}

function openCreateDeck(): void {
  editingDeck.value = null;
  deckForm.title = '';
  deckForm.description = '';
  deckForm.category = 'Tiếng Anh';
  deckForm.accent_color = '#6366f1';
  showDeckModal.value = true;
}

function openEditDeck(deck: Deck): void {
  editingDeck.value = deck;
  deckForm.title = deck.title;
  deckForm.description = deck.description || '';
  deckForm.category = deck.category || 'Tiếng Anh';
  deckForm.accent_color = deck.accent_color || '#6366f1';
  showDeckModal.value = true;
}

async function handleSaveDeck(): Promise<void> {
  if (!deckForm.title.trim() || deckSaving.value) return;
  deckSaving.value = true;
  try {
    if (editingDeck.value) {
      await api.put(`/decks/${editingDeck.value.id}`, deckForm);
      showToast('Đã cập nhật thông tin bộ thẻ.', 'success');
    } else {
      await api.post('/decks', deckForm);
      showToast('Đã tạo bộ thẻ mới thành công!', 'success');
    }
    showDeckModal.value = false;
    await fetchDashboardData();
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể lưu bộ thẻ.'), 'error');
  } finally {
    deckSaving.value = false;
  }
}

async function handleDeleteDeck(deck: Deck): Promise<void> {
  const accepted = await confirmAction({
    title: 'Xác nhận xóa bộ thẻ',
    message: `Bạn có chắc chắn muốn xóa bộ thẻ "${deck.title}" và toàn bộ từ vựng bên trong? Hành động này không thể hoàn tác.`,
    confirmLabel: 'Xóa bộ thẻ',
    cancelLabel: 'Giữ lại',
  });
  if (!accepted) return;

  try {
    await api.delete(`/decks/${deck.id}`);
    showToast(`Đã xóa bộ thẻ "${deck.title}".`, 'success');
    await fetchDashboardData();
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể xóa bộ thẻ.'), 'error');
  }
}

onMounted(() => {
  void fetchDashboardData();
});
</script>

<template>
  <main class="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <!-- Lời chào đầu trang -->
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Xin chào, {{ user?.username || 'Bạn học' }} 👋
        </h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Duy trì nhịp độ mỗi ngày để từ vựng đi sâu vào trí nhớ dài hạn.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <router-link
          v-if="(stats?.due_cards ?? 0) > 0"
          to="/decks/all/practice"
          class="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-105"
        >
          <Play class="h-4 w-4 fill-current" />
          <span>Ôn tập tổng hợp ngay ({{ stats?.due_cards }} thẻ)</span>
        </router-link>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-600"
          @click="openCreateDeck"
        >
          <FolderPlus class="h-4 w-4" />
          <span>Tạo bộ thẻ mới</span>
        </button>
      </div>
    </div>

    <!-- Khung chờ tải dữ liệu -->
    <div v-if="loading" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div
        v-for="n in 4"
        :key="n"
        class="h-40 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      />
    </div>

    <!-- Cụm chỉ số Bento -->
    <section v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <!-- 1. Vòng tròn mục tiêu ngày -->
      <div
        class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-center justify-between">
          <div>
            <span class="text-xs font-bold tracking-wider text-slate-400 uppercase">Mục tiêu ngày</span>
            <p class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {{ stats?.today_reviewed ?? 0 }}
              <span class="text-sm font-semibold text-slate-400">/ {{ stats?.daily_goal ?? 15 }} thẻ</span>
            </p>
          </div>
          <div class="relative flex h-20 w-20 items-center justify-center">
            <svg class="h-20 w-20 -rotate-90" viewBox="0 0 84 84">
              <circle
                cx="42"
                cy="42"
                r="36"
                fill="none"
                stroke="currentColor"
                stroke-width="7"
                class="text-slate-100 dark:text-slate-800"
              />
              <circle
                cx="42"
                cy="42"
                r="36"
                fill="none"
                stroke="currentColor"
                stroke-width="7"
                stroke-linecap="round"
                :stroke-dasharray="ringCircumference"
                :stroke-dashoffset="ringOffset"
                class="text-indigo-600 transition-all duration-500 dark:text-indigo-400"
              />
            </svg>
            <span class="absolute text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
              {{ goalProgress }}%
            </span>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
          <span class="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Target class="h-3.5 w-3.5" /> Mục tiêu:
          </span>
          <div class="flex gap-1">
            <button
              v-for="g in GOAL_OPTIONS"
              :key="g"
              type="button"
              :disabled="savingGoal"
              class="rounded-lg px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-50"
              :class="
                stats?.daily_goal === g
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              "
              @click="handleSelectGoal(g)"
            >
              {{ g }}
            </button>
          </div>
        </div>
      </div>

      <!-- 2. Chuỗi ngày học -->
      <div
        class="flex flex-col justify-between rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-orange-50/70 p-5 shadow-sm dark:border-amber-900/50 dark:from-amber-950/40 dark:to-orange-950/20"
      >
        <div class="flex items-start justify-between">
          <div>
            <span class="text-xs font-bold tracking-wider text-amber-700/80 uppercase dark:text-amber-400">
              Chuỗi ngày học
            </span>
            <p class="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">
              {{ stats?.streak_count ?? 0 }}
              <span class="text-base font-bold text-amber-600 dark:text-amber-400">ngày</span>
            </p>
          </div>
          <div
            class="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-md shadow-orange-500/30"
          >
            <Flame class="h-6 w-6" />
          </div>
        </div>
        <p class="mt-4 text-xs font-medium text-amber-800/80 dark:text-amber-200/80">
          {{
            (stats?.today_reviewed ?? 0) > 0
              ? 'Tuyệt vời! Bạn đã giữ vững chuỗi học hôm nay.'
              : 'Ôn ít nhất 1 thẻ hôm nay để nối dài chuỗi ngày học!'
          }}
        </p>
      </div>

      <!-- 3. Cấp độ & XP -->
      <div
        class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-start justify-between">
          <div>
            <span class="text-xs font-bold tracking-wider text-slate-400 uppercase">Cấp độ & Điểm XP</span>
            <p class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              Cấp độ {{ stats?.level ?? 1 }}
            </p>
            <p class="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              {{ stats?.level_title }}
            </p>
          </div>
          <div
            class="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400"
          >
            <Award class="h-6 w-6" />
          </div>
        </div>

        <div class="mt-4 space-y-1.5">
          <div class="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span class="flex items-center gap-1">
              <Sparkles class="h-3 w-3 text-indigo-500" /> {{ stats?.xp ?? 0 }} điểm XP
            </span>
            <span>{{ xpInCurrentLevel }}/100 XP</span>
          </div>
          <div class="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              class="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
              :style="{ width: `${xpInCurrentLevel}%` }"
            />
          </div>
        </div>
      </div>

      <!-- 4. Từ vựng thành thạo -->
      <div
        class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-start justify-between">
          <div>
            <span class="text-xs font-bold tracking-wider text-slate-400 uppercase">Từ vựng thành thạo</span>
            <p class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {{ stats?.mastered_cards ?? 0 }}
              <span class="text-sm font-semibold text-slate-400">/ {{ stats?.total_cards ?? 0 }} từ</span>
            </p>
          </div>
          <div
            class="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          >
            <CheckCircle2 class="h-6 w-6" />
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between gap-2">
          <span
            class="rounded-full px-2.5 py-1 text-xs font-bold"
            :class="
              (stats?.due_cards ?? 0) > 0
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
                : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300'
            "
          >
            {{ (stats?.due_cards ?? 0) > 0 ? `${stats?.due_cards} thẻ đến hạn` : 'Đã ôn hết hôm nay' }}
          </span>
          <router-link
            to="/decks/all/practice"
            class="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Luyện tập →
          </router-link>
        </div>
      </div>
    </section>

    <!-- Biểu đồ nhiệt 90 ngày -->
    <section
      v-if="stats"
      class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          >
            <CalendarDays class="h-5 w-5" />
          </div>
          <div>
            <h2 class="text-base font-extrabold text-slate-900 dark:text-white">
              Biểu đồ nhiệt chăm chỉ (90 ngày gần nhất)
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Mỗi ô vuông thể hiện số thẻ bạn đã ôn trong ngày.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span>Ít</span>
          <span class="h-3.5 w-3.5 rounded-sm bg-slate-100 dark:bg-slate-800" />
          <span class="h-3.5 w-3.5 rounded-sm bg-emerald-200 dark:bg-emerald-900/70" />
          <span class="h-3.5 w-3.5 rounded-sm bg-emerald-400 dark:bg-emerald-700" />
          <span class="h-3.5 w-3.5 rounded-sm bg-emerald-500" />
          <span class="h-3.5 w-3.5 rounded-sm bg-emerald-600 dark:bg-emerald-400" />
          <span>Nhiều</span>
        </div>
      </div>

      <div class="overflow-x-auto pb-1">
        <div class="inline-flex gap-1.5">
          <div v-for="(col, colIdx) in heatmapColumns" :key="colIdx" class="flex flex-col gap-1.5">
            <div
              v-for="day in col"
              :key="day.date"
              class="h-4 w-4 rounded-[4px] transition-transform hover:scale-125"
              :class="getHeatmapCellClass(day.cards_reviewed)"
              :title="`${formatDateVi(day.date)}: ${day.cards_reviewed} thẻ · ${day.xp_earned} điểm XP`"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- Danh sách bộ thẻ -->
    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <Layers class="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h2 class="text-xl font-extrabold text-slate-900 dark:text-white">
            Bộ thẻ của bạn ({{ decks.length }})
          </h2>
        </div>
      </div>

      <div
        v-if="!loading && decks.length === 0"
        class="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900"
      >
        <BookOpen class="mb-3 h-10 w-10 text-slate-400" />
        <p class="text-base font-bold text-slate-800 dark:text-slate-200">Chưa có bộ thẻ nào</p>
        <p class="mt-1 text-sm text-slate-500">Hãy tạo bộ thẻ đầu tiên để bắt đầu học ngay.</p>
        <button
          type="button"
          class="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
          @click="openCreateDeck"
        >
          <Plus class="h-4 w-4" /> Tạo bộ thẻ
        </button>
      </div>

      <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <article
          v-for="deck in decks"
          :key="deck.id"
          class="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div
            class="absolute top-0 right-0 left-0 h-1.5"
            :style="{ backgroundColor: deck.accent_color || '#6366f1' }"
          />

          <div>
            <div class="mb-3 flex items-start justify-between gap-2">
              <span
                class="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {{ deck.category }}
              </span>

              <div class="flex items-center gap-1">
                <span
                  v-if="deck.due_cards > 0"
                  class="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  {{ deck.due_cards }} cần ôn
                </span>
                <button
                  type="button"
                  class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                  title="Chỉnh sửa bộ thẻ"
                  @click="openEditDeck(deck)"
                >
                  <Edit3 class="h-4 w-4" />
                </button>
                <button
                  type="button"
                  class="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                  title="Xóa bộ thẻ"
                  @click="handleDeleteDeck(deck)"
                >
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>
            </div>

            <h3 class="text-lg font-extrabold text-slate-900 dark:text-white">{{ deck.title }}</h3>
            <p class="mt-1.5 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
              {{ deck.description || 'Bộ thẻ từ vựng cá nhân hóa theo thuật toán SM-2.' }}
            </p>
          </div>

          <div class="mt-5 space-y-4">
            <div class="space-y-1.5">
              <div class="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Thành thạo: {{ deck.mastered_cards }}/{{ deck.total_cards }} thẻ</span>
                <span>{{ deck.mastery_percent }}%</span>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :style="{
                    width: `${deck.mastery_percent}%`,
                    backgroundColor: deck.accent_color || '#6366f1',
                  }"
                />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <router-link
                :to="`/decks/${deck.id}/practice`"
                class="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-700"
              >
                <Play class="h-3.5 w-3.5 fill-current" />
                <span>Luyện tập</span>
              </router-link>
              <router-link
                :to="`/decks/${deck.id}`"
                class="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <BookOpen class="h-3.5 w-3.5" />
                <span>Quản lý thẻ</span>
              </router-link>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Modal Tạo / Chỉnh sửa bộ thẻ -->
    <div
      v-if="showDeckModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      @click.self="showDeckModal = false"
    >
      <div
        class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="mb-5 flex items-center justify-between">
          <h3 class="text-lg font-extrabold text-slate-900 dark:text-white">
            {{ editingDeck ? 'Chỉnh sửa bộ thẻ' : 'Tạo bộ thẻ mới' }}
          </h3>
          <button
            type="button"
            class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            @click="showDeckModal = false"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="handleSaveDeck">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tên bộ thẻ *
            </label>
            <input
              v-model="deckForm.title"
              type="text"
              required
              placeholder="Ví dụ: Từ vựng TOEIC 800+"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mô tả ngắn
            </label>
            <textarea
              v-model="deckForm.description"
              rows="2"
              placeholder="Mô tả mục tiêu của bộ thẻ này..."
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Danh mục
            </label>
            <input
              v-model="deckForm.category"
              type="text"
              placeholder="Tiếng Anh / IELTS / Công nghệ thông tin..."
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label class="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Màu nhấn bộ thẻ
            </label>
            <div class="flex gap-2.5">
              <button
                v-for="color in ACCENT_COLORS"
                :key="color"
                type="button"
                class="h-8 w-8 rounded-full border-2 transition"
                :style="{ backgroundColor: color }"
                :class="
                  deckForm.accent_color === color
                    ? 'scale-110 border-slate-900 dark:border-white'
                    : 'border-transparent opacity-75 hover:opacity-100'
                "
                @click="deckForm.accent_color = color"
              />
            </div>
          </div>

          <div class="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              @click="showDeckModal = false"
            >
              Hủy
            </button>
            <button
              type="submit"
              :disabled="deckSaving"
              class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {{ deckSaving ? 'Đang lưu...' : editingDeck ? 'Cập nhật' : 'Tạo bộ thẻ' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </main>
</template>
