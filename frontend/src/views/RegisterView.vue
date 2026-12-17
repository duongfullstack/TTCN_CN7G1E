<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowRight,
  BrainCircuit,
  GraduationCap,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-vue-next';
import { useAuth } from '../composables/useAuth';
import { useTheme } from '../composables/useTheme';
import { useToast } from '../composables/useToast';
import { extractApiErrorMessage } from '../utils/error';

const router = useRouter();
const { register } = useAuth();
const { isDark, toggleTheme } = useTheme();
const { showToast } = useToast();

const username = ref('');
const email = ref('');
const password = ref('');
const loading = ref(false);
const errorMsg = ref('');

async function handleSubmit(): Promise<void> {
  if (loading.value) return;
  errorMsg.value = '';
  loading.value = true;
  try {
    await register(username.value, email.value, password.value);
    showToast('Tạo tài khoản thành công! Chào mừng bạn đến với FlashLearn.', 'success');
    await router.push('/dashboard');
  } catch (err: unknown) {
    errorMsg.value = extractApiErrorMessage(err, 'Đăng ký thất bại. Vui lòng thử lại.');
  } finally {
    loading.value = false;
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

    <div
      class="relative flex flex-1 flex-col justify-between overflow-hidden bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700 p-8 text-white lg:p-14"
    >
      <div class="relative z-10 flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
          <GraduationCap class="h-6 w-6" />
        </div>
        <span class="text-2xl font-extrabold tracking-tight">FlashLearn</span>
      </div>

      <div class="relative z-10 my-10 max-w-xl space-y-5">
        <span
          class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase backdrop-blur"
        >
          <Sparkles class="h-3.5 w-3.5 text-amber-300" />
          Bắt đầu hành trình mới
        </span>
        <h1 class="text-3xl leading-tight font-extrabold sm:text-4xl">
          Xây dựng kho từ vựng cá nhân hóa theo khoa học trí nhớ
        </h1>
        <p class="text-base text-indigo-100">
          Tự động điền phiên âm IPA, nhập hàng loạt chỉ trong vài giây và luyện phản xạ qua 4 chế độ
          hấp dẫn.
        </p>
        <div class="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
          <BrainCircuit class="h-6 w-6 shrink-0 text-emerald-300" />
          <p class="text-sm text-indigo-50">
            Mỗi thẻ ôn đúng lúc giúp cộng điểm XP, thăng cấp danh hiệu và duy trì chuỗi ngày học đều đặn.
          </p>
        </div>
      </div>

      <p class="relative z-10 text-xs text-indigo-200">
        FlashLearn · Hệ thống Lặp lại Ngắt quãng
      </p>
    </div>

    <div class="flex flex-1 items-center justify-center p-6 sm:p-10 lg:p-14">
      <div
        class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
      >
        <div class="mb-6">
          <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">Tạo tài khoản mới</h2>
          <p class="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Miễn phí hoàn toàn, đồng bộ tiến độ học mọi lúc.
          </p>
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
              Tên người dùng
            </label>
            <div class="relative">
              <UserIcon class="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="username"
                type="text"
                required
                :disabled="loading"
                placeholder="Ví dụ: minhanh99"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Địa chỉ Email
            </label>
            <div class="relative">
              <Mail class="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="email"
                type="email"
                required
                :disabled="loading"
                placeholder="ban@example.com"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <div class="relative">
              <Lock class="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
              <input
                v-model="password"
                type="password"
                minlength="6"
                required
                :disabled="loading"
                placeholder="Nhập mật khẩu tối thiểu 6 ký tự"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{{ loading ? 'Đang tạo tài khoản...' : 'Đăng ký ngay' }}</span>
            <ArrowRight class="h-4 w-4" />
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Đã có tài khoản?
          <router-link
            to="/login"
            class="font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
          >
            Đăng nhập ngay
          </router-link>
        </p>
      </div>
    </div>
  </div>
</template>
