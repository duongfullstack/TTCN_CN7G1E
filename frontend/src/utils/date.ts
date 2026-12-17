export function formatDateVi(dateStr?: string | null): string {
  if (!dateStr) return 'Chưa có';
  // Handle YYYY-MM-DD directly without timezone shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'Chưa xác định';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatRelativeReviewVi(nextReviewIso?: string | null): string {
  if (!nextReviewIso) return 'Đến hạn hôm nay';
  const target = new Date(nextReviewIso);
  if (Number.isNaN(target.getTime())) return 'Đến hạn hôm nay';

  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return 'Đến hạn hôm nay';
  }

  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 1) {
    return `Ngày mai (${formatDateVi(nextReviewIso)})`;
  }
  return `Sau ${diffDays} ngày (${formatDateVi(nextReviewIso)})`;
}
