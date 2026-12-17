import axios from 'axios';

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    if (!err.response || err.code === 'ERR_NETWORK') {
      return 'Không thể kết nối tới máy chủ Backend, vui lòng kiểm tra cổng 5000.';
    }
    const status = err.response.status;
    const serverMessage = (err.response.data as { message?: string } | undefined)?.message;
    if (serverMessage && typeof serverMessage === 'string') {
      return serverMessage;
    }
    if (status === 401) {
      return 'Email hoặc mật khẩu không chính xác.';
    }
    if (status === 404) {
      return 'Không tìm thấy dữ liệu được yêu cầu.';
    }
    if (status >= 500) {
      return 'Máy chủ đang gặp sự cố, vui lòng thử lại sau.';
    }
  }
  return fallback;
}
