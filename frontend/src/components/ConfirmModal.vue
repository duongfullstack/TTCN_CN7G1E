<script setup lang="ts">
import { AlertTriangle, X } from 'lucide-vue-next';
import { useConfirm } from '../composables/useConfirm';

const { confirmState, resolveConfirm } = useConfirm();
</script>

<template>
  <div
    v-if="confirmState.open"
    class="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    @click.self="resolveConfirm(false)"
  >
    <div
      class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="mb-4 flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
          >
            <AlertTriangle class="h-5 w-5" />
          </div>
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white">
            {{ confirmState.title }}
          </h3>
        </div>
        <button
          type="button"
          class="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Đóng hộp thoại"
          @click="resolveConfirm(false)"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <p class="mb-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {{ confirmState.message }}
      </p>

      <div class="flex justify-end gap-2.5">
        <button
          type="button"
          class="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          @click="resolveConfirm(false)"
        >
          {{ confirmState.cancelLabel }}
        </button>
        <button
          type="button"
          class="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700"
          @click="resolveConfirm(true)"
        >
          {{ confirmState.confirmLabel }}
        </button>
      </div>
    </div>
  </div>
</template>
