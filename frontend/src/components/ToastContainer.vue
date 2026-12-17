<script setup lang="ts">
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-vue-next';
import { useToast } from '../composables/useToast';

const { toasts, removeToast } = useToast();
</script>

<template>
  <div
    class="pointer-events-none fixed right-4 bottom-4 z-[70] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
  >
    <div
      v-for="item in toasts"
      :key="item.id"
      class="pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-xl backdrop-blur-md transition-all"
      :class="
        item.type === 'success'
          ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-100'
          : item.type === 'error'
            ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-800 dark:bg-rose-950/90 dark:text-rose-100'
            : item.type === 'warning'
              ? 'border-amber-200 bg-amber-50/95 text-amber-900 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-100'
              : 'border-slate-200 bg-white/95 text-slate-900 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100'
      "
    >
      <CheckCircle2
        v-if="item.type === 'success'"
        class="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
      />
      <AlertCircle
        v-else-if="item.type === 'error' || item.type === 'warning'"
        class="mt-0.5 h-5 w-5 shrink-0"
        :class="item.type === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'"
      />
      <Info v-else class="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />

      <p class="flex-1 text-xs font-semibold leading-relaxed">{{ item.message }}</p>

      <button
        type="button"
        class="rounded-lg p-1 opacity-60 transition hover:opacity-100"
        aria-label="Đóng thông báo"
        @click="removeToast(item.id)"
      >
        <X class="h-4 w-4" />
      </button>
    </div>
  </div>
</template>
