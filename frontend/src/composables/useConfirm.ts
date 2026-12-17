import { ref } from 'vue';

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  resolver: ((accepted: boolean) => void) | null;
}

const state = ref<ConfirmState>({
  open: false,
  title: 'Xác nhận thao tác',
  message: '',
  confirmLabel: 'Xác nhận',
  cancelLabel: 'Hủy',
  resolver: null,
});

export function useConfirm() {
  function confirmAction(options: {
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
  }): Promise<boolean> {
    return new Promise((resolve) => {
      state.value = {
        open: true,
        title: options.title || 'Xác nhận thao tác',
        message: options.message,
        confirmLabel: options.confirmLabel || 'Xác nhận',
        cancelLabel: options.cancelLabel || 'Hủy',
        resolver: resolve,
      };
    });
  }

  function resolveConfirm(accepted: boolean): void {
    const resolve = state.value.resolver;
    state.value = {
      ...state.value,
      open: false,
      resolver: null,
    };
    if (resolve) {
      resolve(accepted);
    }
  }

  return {
    confirmState: state,
    confirmAction,
    resolveConfirm,
  };
}
