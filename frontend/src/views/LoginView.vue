<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowRight,
  BrainCircuit,
  Flame,
  GraduationCap,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-vue-next';
import { useAuth } from '../composables/useAuth';
import { useTheme } from '../composables/useTheme';
import { useToast } from '../composables/useToast';
import { extractApiErrorMessage } from '../utils/error';

const router = useRouter();
const { login } = useAuth();
const { isDark, toggleTheme } = useTheme();
const { showToast } = useToast();

const email = ref('');
const password = ref('');
const loading = ref(false);
const demoLoading = ref(false);
const errorMsg = ref('');

const isBusy = computed(() => loading.value || demoLoading.value);

async function handleSubmit(): Promise<void> {
  if (isBusy.value) return;
  errorMsg.value = '';
  loading.value = true;
  try {
    await login(email.value, password.value);
    showToast('Đăng nhập thành công! Chào mừng bạn quay lại.', 'success');
    await router.push('/dashboard');
  } catch (err: unknown) {
    errorMsg.value = extractApiErrorMessage(
      err,
      'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.'
    );
  } finally {
    loading.value = false;
  }
}

async function handleDemoLogin(): Promise<void> {
  if (isBusy.value) return;
  errorMsg.value = '';
  email.value = 'demo@flashlearn.com';
  password.value = '123456';
  demoLoading.value = true;
  try {
    await login(email.value, password.value);
    showToast('Đã đăng nhập tài khoản Demo thành công!', 'success');
    await router.push('/dashboard');
  } catch (err: unknown) {
    errorMsg.value = extractApiErrorMessage(
      err,
      'Không thể đăng nhập tài khoản Demo. Vui lòng kiểm tra lại kết nối.'
    );
  } finally {
    demoLoading.value = false;
  }
}
</script>

<template>
  <div class="relative flex min-h-screen flex-col lg:flex-row">
    <button
      type="button"
      class="fixed top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/90 text-slate-700 shadow-sm backdrop-blur transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200"
      :title="isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'"
      @click="toggleTheme"
    >
      <Sun v-if="isDark" class="h-4 w-4 text-amber-400" />
      <Moon v-else class="h-4 w-4" />
    </button>

    <!-- Cột giới thiệu bên trái -->
    <div
      class="relative flex flex-1 flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800 p-8 text-white lg:p-14"
    >
      <div class="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div class="absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />

      <div class="relative z-10 flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
          <GraduationCap class="h-6 w-6" />
        </div>
        <span class="text-2xl font-extrabold tracking-tight">FlashLearn</span>
      </div>

      <div class="relative z-10 my-10 max-w-xl space-y-6">
        <span
          class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase backdrop-blur"
        >
          <Sparkles class="h-3.5 w-3.5 text-amber-300" />
          Lặp lại ngắt quãng SM-2
        </span>
        <h1 class="text-3xl leading-tight font-extrabold sm:text-4xl lg:text-5xl">
          Ghi nhớ từ vựng sâu gấp 3 lần bằng Lặp lại Ngắt quãng
        </h1>
        <p class="text-base leading-relaxed text-indigo-100 sm:text-lg">
          Thuật toán SM-2 tự động tính toán thời điểm vàng trước khi bạn kịp quên, kết hợp 4 chế độ
          luyện tập tương tác, chuỗi ngày học và bảng nhiệt 90 ngày đầy cảm hứng.
        </p>

        <div class="grid gap-3 pt-2 sm:grid-cols-3">
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <BrainCircuit class="mb-2 h-5 w-5 text-emerald-300" />
            <p class="text-sm font-bold">Lịch ôn SM-2</p>
            <p class="mt-1 text-xs text-indigo-100">Tối ưu trí nhớ dài hạn</p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <Zap class="mb-2 h-5 w-5 text-amber-300" />
            <p class="text-sm font-bold">4 Chế độ học</p>
            <p class="mt-1 text-xs text-indigo-100">Lật 3D, Trắc nghiệm, Gõ từ, Ghép thẻ</p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <Flame class="mb-2 h-5 w-5 text-orange-300" />
            <p class="text-sm font-bold">Điểm XP & Chuỗi ngày</p>
            <p class="mt-1 text-xs text-indigo-100">Giữ nhịp học mỗi ngày</p>
          </div>
        </div>
      </div>

      <p class="relative z-10 text-xs text-indigo-200">
        Nền tảng học từ vựng FlashLearn · Học thông minh, ghi nhớ bền lâu.
      </p>
    </div>

    <!-- Form đăng nhập bên phải -->
    <div class="flex flex-1 items-center justify-center p-6 sm:p-10 lg:p-14">
      <div
        class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
      >
        <div class="mb-7">
          <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">Chào mừng trở lại</h2>
          <p class="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Đăng nhập để tiếp tục chuỗi ngày học và ôn tập hôm nay.
          </p>
        </div>

        <button
          type="button"
          :disabled="isBusy"
          class="mb-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          @click="handleDemoLogin"
        >
          <Sparkles class="h-4 w-4" />
          <span>{{ demoLoading ? 'Đang đăng nhập...' : 'Đăng nhập nhanh tài khoản Demo' }}</span>
        </button>

        <div class="relative mb-6 flex items-center">
          <div class="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span class="mx-3 text-xs font-medium text-slate-400">hoặc dùng tài khoản của bạn</span>
          <div class="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        <div
          v-if="errorMsg"
          class="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {{ errorMsg }}
        </div>

        <form class="space-y-4" @submit.prevent="handleSubmit">
          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Email hoặc Tên đăng nhập
            </label>
            <div class="relative">
              <Mail class="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="email"
                type="text"
                required
                :disabled="isBusy"
                placeholder="demo@flashlearn.com"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mật khẩu
            </label>
            <div class="relative">
              <Lock class="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="password"
                type="password"
                required
                :disabled="isBusy"
                placeholder="Nhập mật khẩu của bạn"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="isBusy"
            class="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{{ loading ? 'Đang đăng nhập...' : 'Đăng nhập' }}</span>
            <ArrowRight class="h-4 w-4" />
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Chưa có tài khoản?
          <router-link
            to="/register"
            class="font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
          >
            Đăng ký miễn phí
          </router-link>
        </p>
      </div>
    </div>
  </div>
</template>
