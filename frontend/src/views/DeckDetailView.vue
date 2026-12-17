<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  ArrowLeft,
  Edit3,
  FileUp,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-vue-next';
import api from '../api/axios';
import { useConfirm } from '../composables/useConfirm';
import { useToast } from '../composables/useToast';
import type { Deck, Flashcard } from '../types';
import { formatDateVi, formatRelativeReviewVi } from '../utils/date';
import { extractApiErrorMessage } from '../utils/error';
import { speakEnglish } from '../utils/sound';

const route = useRoute();
const { confirmAction } = useConfirm();
const { showToast } = useToast();

const deckId = computed(() => route.params.id as string);

const deck = ref<Deck | null>(null);
const cards = ref<Flashcard[]>([]);
const loading = ref(true);
const searchQuery = ref('');

const editingCardId = ref<number | null>(null);
const savingCard = ref(false);
const lookupLoading = ref(false);
const lookupNotice = ref('');
const lookupSuccess = ref(false);

const cardForm = reactive({
  front_text: '',
  back_text: '',
  phonetic: '',
  example_sentence: '',
});

const showBulkModal = ref(false);
const bulkText = ref('');
const bulkSaving = ref(false);
const bulkError = ref('');

const filteredCards = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return cards.value;
  return cards.value.filter(
    (c) =>
      c.front_text.toLowerCase().includes(q) ||
      c.back_text.toLowerCase().includes(q) ||
      (c.example_sentence || '').toLowerCase().includes(q)
  );
});

const parsedBulkCards = computed(() => {
  return bulkText.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        front_text: parts[0] || '',
        back_text: parts[1] || '',
        phonetic: parts[2] || '',
        example_sentence: parts[3] || '',
      };
    })
    .filter((item) => item.front_text.length > 0 && item.back_text.length > 0);
});

function getCardStatus(card: Flashcard): { label: string; className: string } {
  if (card.interval >= 7) {
    return {
      label: 'Thành thạo',
      className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    };
  }
  if (card.repetitions > 0) {
    return {
      label: 'Đang nhớ',
      className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }
  return {
    label: 'Mới học',
    className: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  };
}

async function fetchDeckAndCards(): Promise<void> {
  loading.value = true;
  try {
    const [deckRes, cardsRes] = await Promise.all([
      api.get<{ deck: Deck }>(`/decks/${deckId.value}`),
      api.get<{ cards: Flashcard[] }>(`/decks/${deckId.value}/cards`),
    ]);
    deck.value = deckRes.data.deck;
    cards.value = cardsRes.data.cards;
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể tải thông tin bộ thẻ.'), 'error');
  } finally {
    loading.value = false;
  }
}

function resetCardForm(): void {
  editingCardId.value = null;
  cardForm.front_text = '';
  cardForm.back_text = '';
  cardForm.phonetic = '';
  cardForm.example_sentence = '';
  lookupNotice.value = '';
  lookupSuccess.value = false;
}

function startEditCard(card: Flashcard): void {
  editingCardId.value = card.id;
  cardForm.front_text = card.front_text;
  cardForm.back_text = card.back_text;
  cardForm.phonetic = card.phonetic || '';
  cardForm.example_sentence = card.example_sentence || '';
  lookupNotice.value = '';
  lookupSuccess.value = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function handleSaveCard(): Promise<void> {
  if (!cardForm.front_text.trim() || !cardForm.back_text.trim() || savingCard.value) return;
  savingCard.value = true;
  try {
    if (editingCardId.value) {
      await api.put(`/cards/${editingCardId.value}`, cardForm);
      showToast('Đã cập nhật thẻ từ vựng.', 'success');
    } else {
      await api.post(`/decks/${deckId.value}/cards`, cardForm);
      showToast('Đã thêm thẻ mới vào bộ thẻ!', 'success');
    }
    resetCardForm();
    await fetchDeckAndCards();
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể lưu thẻ từ vựng.'), 'error');
  } finally {
    savingCard.value = false;
  }
}

async function handleDeleteCard(card: Flashcard): Promise<void> {
  const accepted = await confirmAction({
    title: 'Xác nhận xóa thẻ',
    message: `Bạn có chắc chắn muốn xóa thẻ "${card.front_text}" khỏi bộ thẻ này?`,
    confirmLabel: 'Xóa thẻ',
    cancelLabel: 'Giữ lại',
  });
  if (!accepted) return;

  try {
    await api.delete(`/cards/${card.id}`);
    showToast(`Đã xóa thẻ "${card.front_text}".`, 'success');
    await fetchDeckAndCards();
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể xóa thẻ.'), 'error');
  }
}

interface DictionaryApiPhonetic {
  text?: string;
  audio?: string;
}

interface DictionaryApiMeaning {
  definitions?: Array<{
    definition?: string;
    example?: string;
  }>;
}

interface DictionaryApiEntry {
  phonetic?: string;
  phonetics?: DictionaryApiPhonetic[];
  meanings?: DictionaryApiMeaning[];
}

async function handleAutoFillDictionary(): Promise<void> {
  const rawWord = cardForm.front_text.trim().split(/\s+/)[0];
  if (!rawWord) {
    lookupSuccess.value = false;
    lookupNotice.value = 'Vui lòng nhập từ tiếng Anh vào ô Từ vựng trước khi tra tự động.';
    return;
  }

  lookupLoading.value = true;
  lookupNotice.value = '';
  lookupSuccess.value = false;

  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(rawWord.toLowerCase())}`
    );

    if (!response.ok) {
      // Preserve existing user input on 404 or missing entry
      lookupNotice.value =
        'Không tìm thấy từ này trong từ điển tự động, bạn hãy nhập thủ công.';
      return;
    }

    const entries = (await response.json()) as DictionaryApiEntry[];
    const first = entries[0];
    if (!first) {
      lookupNotice.value =
        'Không tìm thấy từ này trong từ điển tự động, bạn hãy nhập thủ công.';
      return;
    }

    const foundPhonetic =
      first.phonetic || first.phonetics?.find((p) => Boolean(p.text))?.text || '';
    if (foundPhonetic) {
      cardForm.phonetic = foundPhonetic;
    }

    let foundExample = '';
    for (const meaning of first.meanings || []) {
      for (const def of meaning.definitions || []) {
        if (def.example) {
          foundExample = def.example;
          break;
        }
      }
      if (foundExample) break;
    }
    if (foundExample) {
      cardForm.example_sentence = foundExample;
    }

    const audioUrl = first.phonetics?.find((p) => Boolean(p.audio))?.audio;
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.onerror = () => speakEnglish(cardForm.front_text);
      void audio.play().catch(() => speakEnglish(cardForm.front_text));
    } else {
      speakEnglish(cardForm.front_text);
    }

    if (foundPhonetic || foundExample) {
      lookupSuccess.value = true;
      lookupNotice.value = 'Đã tự động điền phiên âm IPA và câu ví dụ thành công!';
    } else {
      lookupSuccess.value = false;
      lookupNotice.value =
        'Đã phát âm thử, nhưng từ này chưa có IPA hoặc câu ví dụ trong từ điển tự động.';
    }
  } catch {
    lookupSuccess.value = false;
    lookupNotice.value =
      'Không tìm thấy từ này trong từ điển tự động, bạn hãy nhập thủ công.';
  } finally {
    lookupLoading.value = false;
  }
}

async function handleBulkImport(): Promise<void> {
  bulkError.value = '';
  if (parsedBulkCards.value.length === 0) {
    bulkError.value = 'Vui lòng nhập ít nhất 1 dòng theo định dạng: Từ vựng | Nghĩa tiếng Việt';
    return;
  }
  bulkSaving.value = true;
  try {
    const count = parsedBulkCards.value.length;
    await api.post(`/decks/${deckId.value}/cards/bulk`, {
      cards: parsedBulkCards.value,
    });
    bulkText.value = '';
    showBulkModal.value = false;
    showToast(`Đã nhập thành công ${count} thẻ mới!`, 'success');
    await fetchDeckAndCards();
  } catch (err: unknown) {
    bulkError.value = extractApiErrorMessage(err, 'Lỗi khi nhập hàng loạt. Vui lòng thử lại.');
  } finally {
    bulkSaving.value = false;
  }
}

onMounted(() => {
  void fetchDeckAndCards();
});
</script>

<template>
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <!-- Tiêu đề & hành động nhanh -->
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div class="space-y-1">
        <router-link
          to="/dashboard"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-indigo-600 dark:text-slate-400"
        >
          <ArrowLeft class="h-3.5 w-3.5" /> Quay lại Bảng điều khiển
        </router-link>
        <h1 class="text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          {{ deck?.title || 'Quản lý bộ thẻ' }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400">
          {{ deck?.description || 'Thêm, tra từ điển tự động và quản lý từ vựng của bạn.' }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          @click="showBulkModal = true"
        >
          <FileUp class="h-4 w-4" />
          <span>Nhập nhanh hàng loạt</span>
        </button>

        <router-link
          :to="`/decks/${deckId}/practice`"
          class="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-700"
        >
          <Play class="h-4 w-4 fill-current" />
          <span>Trung tâm Luyện tập</span>
        </router-link>
      </div>
    </div>

    <!-- Form Thêm / Sửa thẻ với Tự động điền IPA & Ví dụ -->
    <section
      class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <Sparkles class="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h2 class="text-base font-extrabold text-slate-900 dark:text-white">
            {{ editingCardId ? 'Chỉnh sửa thẻ từ vựng' : 'Thêm thẻ mới nhanh chóng' }}
          </h2>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="lookupLoading"
            class="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
            @click="handleAutoFillDictionary"
          >
            <Wand2 class="h-3.5 w-3.5" />
            <span>{{ lookupLoading ? 'Đang tra...' : 'Tự động điền IPA & Ví dụ' }}</span>
          </button>

          <button
            v-if="cardForm.front_text.trim()"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            @click="speakEnglish(cardForm.front_text)"
          >
            <Volume2 class="h-3.5 w-3.5 text-indigo-500" />
            <span>Nghe thử</span>
          </button>
        </div>
      </div>

      <p
        v-if="lookupNotice"
        class="mb-4 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
        :class="
          lookupSuccess
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
        "
      >
        {{ lookupNotice }}
      </p>

      <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="handleSaveCard">
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Từ vựng / Thuật ngữ (Tiếng Anh) *
          </label>
          <input
            v-model="cardForm.front_text"
            type="text"
            required
            placeholder="Ví dụ: Resilient"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Nghĩa tiếng Việt *
          </label>
          <input
            v-model="cardForm.back_text"
            type="text"
            required
            placeholder="Ví dụ: Kiên cường, phục hồi nhanh"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Phiên âm IPA
          </label>
          <input
            v-model="cardForm.phonetic"
            type="text"
            placeholder="/rɪˈzɪl.i.ənt/"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Câu ví dụ minh họa
          </label>
          <input
            v-model="cardForm.example_sentence"
            type="text"
            placeholder="Ví dụ: A resilient system recovers quickly from failures."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div class="flex items-center justify-end gap-2 sm:col-span-2">
          <button
            v-if="editingCardId"
            type="button"
            class="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            @click="resetCardForm"
          >
            Hủy sửa
          </button>
          <button
            type="submit"
            :disabled="savingCard"
            class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Plus class="h-4 w-4" />
            <span>{{ savingCard ? 'Đang lưu...' : editingCardId ? 'Lưu cập nhật' : 'Thêm thẻ vào bộ' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Danh sách thẻ -->
    <section class="space-y-4">
      <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 class="text-lg font-extrabold text-slate-900 dark:text-white">
          Danh sách thẻ ({{ cards.length }})
        </h2>

        <div class="relative w-full sm:w-72">
          <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Tìm từ vựng hoặc nghĩa..."
            class="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div v-if="loading" class="space-y-3">
        <div
          v-for="n in 4"
          :key="n"
          class="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        />
      </div>

      <div
        v-else-if="filteredCards.length === 0"
        class="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900"
      >
        Chưa có thẻ phù hợp. Hãy thêm thẻ mới hoặc dùng tính năng Nhập nhanh hàng loạt!
      </div>

      <div v-else class="grid gap-3">
        <article
          v-for="card in filteredCards"
          :key="card.id"
          class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-800"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-base font-extrabold text-slate-900 dark:text-white">
                {{ card.front_text }}
              </span>
              <span
                v-if="card.phonetic"
                class="font-mono text-xs text-slate-500 dark:text-slate-400"
              >
                {{ card.phonetic }}
              </span>
              <span
                class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                :class="getCardStatus(card).className"
              >
                {{ getCardStatus(card).label }}
              </span>
              <span class="text-[11px] text-slate-400">
                · Ôn lại: {{ formatRelativeReviewVi(card.next_review) }}
              </span>
            </div>

            <p class="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              {{ card.back_text }}
            </p>
            <p v-if="card.example_sentence" class="text-xs italic text-slate-500 dark:text-slate-400">
              "{{ card.example_sentence }}"
            </p>
            <p class="text-[11px] text-slate-400">
              Tạo ngày: {{ formatDateVi(card.created_at) }} · Chu kỳ {{ card.interval }} ngày
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              class="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-indigo-950/60"
              title="Nghe phát âm"
              @click="speakEnglish(card.front_text)"
            >
              <Volume2 class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Chỉnh sửa thẻ"
              @click="startEditCard(card)"
            >
              <Edit3 class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950/50"
              title="Xóa thẻ"
              @click="handleDeleteCard(card)"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- Modal Nhập nhanh hàng loạt -->
    <div
      v-if="showBulkModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      @click.self="showBulkModal = false"
    >
      <div
        class="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h3 class="text-lg font-extrabold text-slate-900 dark:text-white">
              Nhập nhanh hàng loạt
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Mỗi dòng 1 thẻ theo cú pháp:
              <code class="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                Từ vựng | Nghĩa tiếng Việt | Phiên âm (tùy chọn) | Ví dụ (tùy chọn)
              </code>
            </p>
          </div>
          <button
            type="button"
            class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            @click="showBulkModal = false"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div
          v-if="bulkError"
          class="mb-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
        >
          {{ bulkError }}
        </div>

        <textarea
          v-model="bulkText"
          rows="8"
          placeholder="Throughput | Thông lượng xử lý | /ˈθruː.pʊt/ | Caching boosts system throughput.&#10;Bottleneck | Điểm nghẽn cổ chai | /ˈbɒt.əl.nek/ | Database I/O was our main bottleneck."
          class="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />

        <div class="mt-4 flex items-center justify-between">
          <span class="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            Đã nhận diện: {{ parsedBulkCards.length }} thẻ hợp lệ
          </span>
          <div class="flex gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
              @click="showBulkModal = false"
            >
              Đóng
            </button>
            <button
              type="button"
              :disabled="bulkSaving || parsedBulkCards.length === 0"
              class="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              @click="handleBulkImport"
            >
              {{ bulkSaving ? 'Đang nhập...' : `Thêm ${parsedBulkCards.length} thẻ` }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
