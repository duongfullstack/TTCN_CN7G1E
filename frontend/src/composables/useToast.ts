import { ref } from 'vue';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const toasts = ref<ToastItem[]>([]);
let nextToastId = 1;

export function useToast() {
  function removeToast(id: number): void {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function showToast(message: string, type: ToastType = 'info', durationMs = 3500): void {
    const id = nextToastId++;
    toasts.value = [...toasts.value, { id, message, type }];
    if (durationMs > 0) {
      window.setTimeout(() => removeToast(id), durationMs);
    }
  }

  return {
    toasts,
    showToast,
    removeToast,
  };
}
