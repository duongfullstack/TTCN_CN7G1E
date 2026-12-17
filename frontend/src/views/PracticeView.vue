<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  Keyboard,
  Layers,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-vue-next';
import api from '../api/axios';
import { useAuth } from '../composables/useAuth';
import { useToast } from '../composables/useToast';
import type { Deck, Flashcard, ReviewQuality, User } from '../types';
import { extractApiErrorMessage } from '../utils/error';
import {
  playCompleteSound,
  playErrorSound,
  playFlipSound,
  playSuccessSound,
  speakEnglish,
} from '../utils/sound';

type PracticeMode = 'flip' | 'quiz' | 'typing' | 'match';

interface QuizQuestion {
  card: Flashcard;
  options: string[];
}

interface MatchTile {
  uid: string;
  cardId: number;
  side: 'front' | 'back';
  text: string;
  matched: boolean;
}

interface DiffChar {
  char: string;
  ok: boolean;
}

const route = useRoute();
const { user, patchUserStats } = useAuth();
const { showToast } = useToast();

const deckId = computed(() => route.params.id as string);
const isAllDecks = computed(() => deckId.value === 'all');

const deck = ref<Deck | null>(null);
const dueCards = ref<Flashcard[]>([]);
const allCards = ref<Flashcard[]>([]);
const globalCardsPool = ref<Flashcard[]>([]);
const loading = ref(true);

const activeMode = ref<PracticeMode>('flip');
const studyAllInFlip = ref(false);

// ==========================================
// CHẾ ĐỘ 1: LẬT THẺ 3D THÔNG MINH (SM-2)
// ==========================================
const flipIndex = ref(0);
const isFlipped = ref(false);
const flipSubmitting = ref(false);
const flipSessionXp = ref(0);
const flipSessionReviewed = ref(0);
const flipCompleted = ref(false);

const flipDeck = computed(() => (studyAllInFlip.value ? allCards.value : dueCards.value));
const currentFlipCard = computed(() => flipDeck.value[flipIndex.value] ?? null);

function predictNextInterval(card: Flashcard, quality: ReviewQuality): string {
  if (quality < 3) return '1 ngày';
  let nextInterval = 1;
  if (card.repetitions === 0) {
    nextInterval = 1;
  } else if (card.repetitions === 1) {
    nextInterval = 6;
  } else {
    nextInterval = Math.round(card.interval * card.ease_factor);
  }
  return `${nextInterval} ngày`;
}

function toggleFlipCard(): void {
  if (!currentFlipCard.value) return;
  isFlipped.value = !isFlipped.value;
  playFlipSound();
}

function triggerCelebrationConfetti(): void {
  try {
    void confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.65 },
    });
  } catch {
    // Ignore confetti errors in headless browsers
  }
}

async function gradeFlipCard(quality: ReviewQuality): Promise<void> {
  const card = currentFlipCard.value;
  if (!card || flipSubmitting.value) return;
  flipSubmitting.value = true;

  try {
    const prevReviewed = user.value?.today_reviewed ?? 0;
    const goal = user.value?.daily_goal ?? 15;

    const res = await api.post<{
      card: Flashcard;
      xpEarned: number;
      user: Partial<User>;
    }>(`/cards/${card.id}/review`, { quality });

    patchUserStats(res.data.user);
    flipSessionXp.value += res.data.xpEarned;
    flipSessionReviewed.value += 1;

    if (!studyAllInFlip.value) {
      dueCards.value = dueCards.value.filter((c) => c.id !== card.id);
    }

    if (quality === 1) {
      playErrorSound();
    } else {
      playSuccessSound();
    }

    const newReviewed = res.data.user.today_reviewed ?? prevReviewed + 1;
    if (prevReviewed < goal && newReviewed >= goal) {
      triggerCelebrationConfetti();
      showToast('Chúc mừng! Bạn đã hoàn thành mục tiêu học hôm nay!', 'success');
    }

    isFlipped.value = false;

    if (studyAllInFlip.value) {
      if (flipIndex.value + 1 < flipDeck.value.length) {
        flipIndex.value += 1;
        const nextCard = flipDeck.value[flipIndex.value];
        if (nextCard) {
          setTimeout(() => speakEnglish(nextCard.front_text), 180);
        }
      } else {
        flipCompleted.value = true;
        playCompleteSound();
        triggerCelebrationConfetti();
      }
    } else if (dueCards.value.length > 0) {
      flipIndex.value = 0;
      const nextCard = dueCards.value[0];
      if (nextCard) {
        setTimeout(() => speakEnglish(nextCard.front_text), 180);
      }
    } else {
      flipCompleted.value = true;
      playCompleteSound();
      triggerCelebrationConfetti();
    }
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể lưu kết quả ôn tập thẻ.'), 'error');
  } finally {
    flipSubmitting.value = false;
  }
}

function restartFlip(useAll: boolean): void {
  studyAllInFlip.value = useAll;
  flipIndex.value = 0;
  isFlipped.value = false;
  flipSessionXp.value = 0;
  flipSessionReviewed.value = 0;
  flipCompleted.value = false;
  const first = (useAll ? allCards.value : dueCards.value)[0];
  if (first) {
    speakEnglish(first.front_text);
  }
}

// ==========================================
// CHẾ ĐỘ 2: TRẮC NGHIỆM NHANH (SPEED QUIZ)
// ==========================================
const quizQuestions = ref<QuizQuestion[]>([]);
const quizIndex = ref(0);
const quizTimeLeft = ref(10);
const quizCombo = ref(0);
const quizMaxCombo = ref(0);
const quizScoreXp = ref(0);
const quizCorrectCount = ref(0);
const quizSelectedOption = ref<string | null>(null);
const quizAnswered = ref(false);
const quizFinished = ref(false);
const quizInsufficientMsg = ref('');
let quizTimer: number | null = null;

const currentQuiz = computed(() => quizQuestions.value[quizIndex.value] ?? null);

function clearQuizTimer(): void {
  if (quizTimer !== null) {
    window.clearInterval(quizTimer);
    quizTimer = null;
  }
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function startQuiz(): void {
  clearQuizTimer();
  quizInsufficientMsg.value = '';
  quizQuestions.value = [];

  // Tập hợp tất cả nghĩa khác nhau từ bộ thẻ hiện tại + các bộ thẻ khác của user
  const combinedSource = [...allCards.value, ...globalCardsPool.value];
  const uniqueMeanings = Array.from(
    new Set(combinedSource.map((c) => c.back_text.trim()).filter((m) => m.length > 0))
  );

  if (allCards.value.length === 0 || uniqueMeanings.length < 4) {
    quizInsufficientMsg.value =
      'Cần tối thiểu 4 thẻ có nghĩa khác nhau (trong bộ này hoặc các bộ thẻ của bạn) để chơi chế độ Trắc nghiệm nhanh.';
    return;
  }

  const pool = shuffleArray(allCards.value).slice(0, 10);
  const builtQuestions: QuizQuestion[] = [];

  for (const card of pool) {
    const candidateDistractors = uniqueMeanings.filter((m) => m !== card.back_text.trim());
    const distractors = shuffleArray(candidateDistractors).slice(0, 3);
    if (distractors.length < 3) continue;
    const options = shuffleArray([card.back_text, ...distractors]);
    builtQuestions.push({ card, options });
  }

  if (builtQuestions.length === 0) {
    quizInsufficientMsg.value = 'Cần tối thiểu 4 thẻ để chơi chế độ Trắc nghiệm nhanh.';
    return;
  }

  quizQuestions.value = builtQuestions;
  quizIndex.value = 0;
  quizCombo.value = 0;
  quizMaxCombo.value = 0;
  quizScoreXp.value = 0;
  quizCorrectCount.value = 0;
  quizFinished.value = false;
  startQuizQuestionTimer();
}

function startQuizQuestionTimer(): void {
  clearQuizTimer();
  quizTimeLeft.value = 10;
  quizSelectedOption.value = null;
  quizAnswered.value = false;

  if (!currentQuiz.value) return;

  quizTimer = window.setInterval(() => {
    if (quizTimeLeft.value > 0) {
      quizTimeLeft.value = Number((quizTimeLeft.value - 0.1).toFixed(1));
    }
    if (quizTimeLeft.value <= 0) {
      clearQuizTimer();
      handleQuizTimeout();
    }
  }, 100);
}

function handleQuizTimeout(): void {
  if (quizAnswered.value) return;
  quizAnswered.value = true;
  quizCombo.value = 0;
  playErrorSound();
  setTimeout(() => void advanceQuiz(), 950);
}

function selectQuizOption(option: string): void {
  if (quizAnswered.value || !currentQuiz.value) return;
  clearQuizTimer();
  quizAnswered.value = true;
  quizSelectedOption.value = option;

  if (option === currentQuiz.value.card.back_text) {
    quizCombo.value += 1;
    quizMaxCombo.value = Math.max(quizMaxCombo.value, quizCombo.value);
    quizCorrectCount.value += 1;
    const multiplier = Math.min(3, quizCombo.value);
    quizScoreXp.value += 10 * multiplier;
    playSuccessSound();
  } else {
    quizCombo.value = 0;
    playErrorSound();
  }

  setTimeout(() => void advanceQuiz(), 950);
}

async function advanceQuiz(): Promise<void> {
  if (quizIndex.value + 1 < quizQuestions.value.length) {
    quizIndex.value += 1;
    startQuizQuestionTimer();
  } else {
    clearQuizTimer();
    quizFinished.value = true;
    playCompleteSound();
    triggerCelebrationConfetti();
    if (quizScoreXp.value > 0 || quizQuestions.value.length > 0) {
      try {
        const res = await api.post<{ user: Partial<User> }>('/stats/bonus-xp', {
          xp: quizScoreXp.value,
          cardsCount: quizQuestions.value.length,
        });
        patchUserStats(res.data.user);
        showToast(`Đã cộng +${quizScoreXp.value} điểm XP vào hồ sơ của bạn!`, 'success');
      } catch (err: unknown) {
        showToast(extractApiErrorMessage(err, 'Không thể lưu điểm thưởng Trắc nghiệm.'), 'error');
      }
    }
  }
}

// ==========================================
// CHẾ ĐỘ 3: LUYỆN GÕ CHÍNH TẢ
// ==========================================
const typingCards = ref<Flashcard[]>([]);
const typingIndex = ref(0);
const typingInput = ref('');
const typingChecked = ref(false);
const typingIsCorrect = ref(false);
const typingShowHint = ref(false);
const typingCorrectCount = ref(0);
const typingFinished = ref(false);
const typingDiff = ref<DiffChar[]>([]);

const currentTypingCard = computed(() => typingCards.value[typingIndex.value] ?? null);

function startTyping(): void {
  typingCards.value = shuffleArray(allCards.value).slice(0, 10);
  typingIndex.value = 0;
  typingInput.value = '';
  typingChecked.value = false;
  typingIsCorrect.value = false;
  typingShowHint.value = false;
  typingCorrectCount.value = 0;
  typingFinished.value = false;
  typingDiff.value = [];

  if (typingCards.value[0]) {
    setTimeout(() => speakEnglish(typingCards.value[0].front_text), 180);
  }
}

function submitTypingAnswer(): void {
  const card = currentTypingCard.value;
  if (!card || typingChecked.value) return;

  const target = card.front_text.trim();
  const attempt = typingInput.value.trim();

  const maxLen = Math.max(target.length, attempt.length);
  const diff: DiffChar[] = [];
  for (let i = 0; i < maxLen; i += 1) {
    const targetChar = target[i] ?? '';
    const attemptChar = attempt[i] ?? '';
    const ok =
      targetChar.length > 0 && attemptChar.toLowerCase() === targetChar.toLowerCase();
    diff.push({
      char: attemptChar || targetChar || '_',
      ok,
    });
  }

  typingDiff.value = diff;
  typingChecked.value = true;
  typingIsCorrect.value = attempt.toLowerCase() === target.toLowerCase();

  if (typingIsCorrect.value) {
    typingCorrectCount.value += 1;
    playSuccessSound();
  } else {
    playErrorSound();
  }
}

async function nextTypingCard(): Promise<void> {
  if (typingIndex.value + 1 < typingCards.value.length) {
    typingIndex.value += 1;
    typingInput.value = '';
    typingChecked.value = false;
    typingIsCorrect.value = false;
    typingShowHint.value = false;
    typingDiff.value = [];
    const next = typingCards.value[typingIndex.value];
    if (next) {
      setTimeout(() => speakEnglish(next.front_text), 150);
    }
  } else {
    typingFinished.value = true;
    playCompleteSound();
    triggerCelebrationConfetti();
    const earned = typingCorrectCount.value * 12;
    if (earned > 0 || typingCards.value.length > 0) {
      try {
        const res = await api.post<{ user: Partial<User> }>('/stats/bonus-xp', {
          xp: earned,
          cardsCount: typingCards.value.length,
        });
        patchUserStats(res.data.user);
        showToast(`Đã lưu kết quả gõ chính tả (+${earned} XP)!`, 'success');
      } catch (err: unknown) {
        showToast(extractApiErrorMessage(err, 'Không thể lưu điểm thưởng gõ chính tả.'), 'error');
      }
    }
  }
}

// ==========================================
// CHẾ ĐỘ 4: GHÉP THẺ TỐC ĐỘ (MEMORY MATCH)
// ==========================================
const matchTiles = ref<MatchTile[]>([]);
const selectedTileIds = ref<string[]>([]);
const mismatchTileIds = ref<string[]>([]);
const matchElapsed = ref(0);
const matchFinished = ref(false);
const matchPersonalBest = ref<number | null>(null);
const matchNewRecord = ref(false);
const matchInsufficientMsg = ref('');
let matchTimer: number | null = null;

function clearMatchTimer(): void {
  if (matchTimer !== null) {
    window.clearInterval(matchTimer);
    matchTimer = null;
  }
}

function bestRecordKey(): string {
  return `flashlearn_match_best_${deckId.value}`;
}

function startMatchGame(): void {
  clearMatchTimer();
  matchInsufficientMsg.value = '';
  matchTiles.value = [];

  if (allCards.value.length < 2) {
    matchInsufficientMsg.value = 'Cần tối thiểu 2 thẻ để chơi chế độ Ghép thẻ tốc độ.';
    return;
  }

  const savedBest = localStorage.getItem(bestRecordKey());
  matchPersonalBest.value = savedBest ? Number(savedBest) : null;
  matchNewRecord.value = false;

  const pairCount = Math.min(6, allCards.value.length);
  const chosen = shuffleArray(allCards.value).slice(0, pairCount);
  const tiles: MatchTile[] = [];

  chosen.forEach((c) => {
    tiles.push({
      uid: `front-${c.id}`,
      cardId: c.id,
      side: 'front',
      text: c.front_text,
      matched: false,
    });
    tiles.push({
      uid: `back-${c.id}`,
      cardId: c.id,
      side: 'back',
      text: c.back_text,
      matched: false,
    });
  });

  matchTiles.value = shuffleArray(tiles);
  selectedTileIds.value = [];
  mismatchTileIds.value = [];
  matchElapsed.value = 0;
  matchFinished.value = false;

  matchTimer = window.setInterval(() => {
    matchElapsed.value = Number((matchElapsed.value + 0.1).toFixed(1));
  }, 100);
}

async function handleSelectMatchTile(tile: MatchTile): Promise<void> {
  if (tile.matched || mismatchTileIds.value.length > 0) return;
  if (selectedTileIds.value.includes(tile.uid)) {
    selectedTileIds.value = [];
    return;
  }

  selectedTileIds.value = [...selectedTileIds.value, tile.uid];
  if (selectedTileIds.value.length < 2) return;

  const [firstUid, secondUid] = selectedTileIds.value;
  const firstTile = matchTiles.value.find((t) => t.uid === firstUid);
  const secondTile = matchTiles.value.find((t) => t.uid === secondUid);
  selectedTileIds.value = [];

  if (!firstTile || !secondTile) return;

  if (firstTile.cardId === secondTile.cardId && firstTile.side !== secondTile.side) {
    firstTile.matched = true;
    secondTile.matched = true;
    playSuccessSound();

    if (matchTiles.value.every((t) => t.matched)) {
      clearMatchTimer();
      matchFinished.value = true;
      playCompleteSound();
      triggerCelebrationConfetti();

      if (matchPersonalBest.value === null || matchElapsed.value < matchPersonalBest.value) {
        matchPersonalBest.value = matchElapsed.value;
        matchNewRecord.value = true;
        localStorage.setItem(bestRecordKey(), String(matchElapsed.value));
      }

      const pairsCount = matchTiles.value.length / 2;
      const bonusXp = pairsCount * 10;
      try {
        const res = await api.post<{ user: Partial<User> }>('/stats/bonus-xp', {
          xp: bonusXp,
          cardsCount: pairsCount,
        });
        patchUserStats(res.data.user);
        showToast(`Hoàn thành ghép thẻ! Cộng +${bonusXp} XP.`, 'success');
      } catch (err: unknown) {
        showToast(extractApiErrorMessage(err, 'Không thể lưu điểm thưởng ghép thẻ.'), 'error');
      }
    }
  } else {
    mismatchTileIds.value = [firstTile.uid, secondTile.uid];
    playErrorSound();
    setTimeout(() => {
      mismatchTileIds.value = [];
    }, 450);
  }
}

// ==========================================
// TẢI DỮ LIỆU & CHUYỂN CHẾ ĐỘ HỌC
// ==========================================
async function loadPracticeData(): Promise<void> {
  loading.value = true;
  try {
    const [dueRes, allRes] = await Promise.all([
      api.get<{ cards: Flashcard[] }>(`/decks/${deckId.value}/study`),
      api.get<{ cards: Flashcard[] }>(`/decks/${deckId.value}/study?all=true`),
    ]);

    dueCards.value = dueRes.data.cards;
    allCards.value = allRes.data.cards;

    if (!isAllDecks.value) {
      const deckRes = await api.get<{ deck: Deck }>(`/decks/${deckId.value}`);
      deck.value = deckRes.data.deck;

      // Nếu bộ thẻ có < 4 thẻ, lấy thêm thẻ từ các bộ khác để tạo đáp án nhiễu cho Speed Quiz
      if (allCards.value.length < 4) {
        try {
          const globalRes = await api.get<{ cards: Flashcard[] }>('/decks/all/study?all=true');
          globalCardsPool.value = globalRes.data.cards;
        } catch {
          globalCardsPool.value = [];
        }
      }
    }

    // Nếu đã ôn hết thẻ đến hạn hôm nay (dueCards === 0), giữ studyAllInFlip = false để hiển thị màn hình chúc mừng
    studyAllInFlip.value = false;
    flipIndex.value = 0;
    isFlipped.value = false;
    flipCompleted.value = false;
  } catch (err: unknown) {
    showToast(extractApiErrorMessage(err, 'Không thể tải dữ liệu luyện tập.'), 'error');
  } finally {
    loading.value = false;
  }
}

function switchMode(mode: PracticeMode): void {
  activeMode.value = mode;
  clearQuizTimer();
  clearMatchTimer();

  if (mode === 'quiz') {
    startQuiz();
  } else if (mode === 'typing') {
    startTyping();
  } else if (mode === 'match') {
    startMatchGame();
  }
}

function handleKeydown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (activeMode.value === 'typing' && e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (currentTypingCard.value) speakEnglish(currentTypingCard.value.front_text);
    }
    return;
  }

  if (activeMode.value === 'flip' && currentFlipCard.value && !flipCompleted.value) {
    if (e.code === 'Space') {
      e.preventDefault();
      toggleFlipCard();
    } else if (e.key.toLowerCase() === 'r') {
      speakEnglish(currentFlipCard.value.front_text);
    } else if (isFlipped.value) {
      if (e.key === '1') void gradeFlipCard(1);
      else if (e.key === '2') void gradeFlipCard(3);
      else if (e.key === '3') void gradeFlipCard(4);
      else if (e.key === '4') void gradeFlipCard(5);
    }
  }
}

watch(deckId, () => {
  void loadPracticeData();
});

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  void loadPracticeData();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  clearQuizTimer();
  clearMatchTimer();
});
</script>

<template>
  <main class="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
    <!-- Đầu trang & Bộ chuyển 4 chế độ -->
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <router-link
          to="/dashboard"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-indigo-600 dark:text-slate-400"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
          Quay lại Bảng điều khiển
        </router-link>
        <h1 class="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
          {{ isAllDecks ? 'Ôn tập tổng hợp đa bộ thẻ' : deck?.title || 'Trung tâm Luyện tập' }}
        </h1>
      </div>

      <div
        class="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition"
          :class="
            activeMode === 'flip'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          @click="switchMode('flip')"
        >
          <Layers class="h-3.5 w-3.5" /> Lật thẻ 3D
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition"
          :class="
            activeMode === 'quiz'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          @click="switchMode('quiz')"
        >
          <Zap class="h-3.5 w-3.5" /> Trắc nghiệm nhanh
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition"
          :class="
            activeMode === 'typing'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          @click="switchMode('typing')"
        >
          <Keyboard class="h-3.5 w-3.5" /> Gõ chính tả
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition"
          :class="
            activeMode === 'match'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          @click="switchMode('match')"
        >
          <Gamepad2 class="h-3.5 w-3.5" /> Ghép thẻ tốc độ
        </button>
      </div>
    </div>

    <!-- Đang tải / Bộ thẻ trống -->
    <div
      v-if="loading"
      class="h-80 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    />

    <div
      v-else-if="allCards.length === 0"
      class="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900"
    >
      <p class="text-base font-bold text-slate-800 dark:text-slate-200">
        Bộ thẻ này chưa có từ vựng nào!
      </p>
      <router-link
        :to="isAllDecks ? '/dashboard' : `/decks/${deckId}`"
        class="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white"
      >
        Thêm thẻ ngay
      </router-link>
    </div>

    <!-- ===================================== -->
    <!-- CHẾ ĐỘ 1: LẬT THẺ 3D THÔNG MINH (SM-2) -->
    <!-- ===================================== -->
    <section v-else-if="activeMode === 'flip'" class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="rounded-lg px-2.5 py-1 transition"
            :class="
              !studyAllInFlip
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            "
            @click="restartFlip(false)"
          >
            Thẻ đến hạn ({{ dueCards.length }})
          </button>
          <button
            type="button"
            class="rounded-lg px-2.5 py-1 transition"
            :class="
              studyAllInFlip
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            "
            @click="restartFlip(true)"
          >
            Tất cả thẻ ({{ allCards.length }})
          </button>
        </div>

        <span v-if="!flipCompleted && currentFlipCard">
          Thẻ {{ flipIndex + 1 }} / {{ flipDeck.length }} · Phiên này: +{{ flipSessionXp }} XP
        </span>
      </div>

      <!-- Màn hình chúc mừng khi đã ôn hết thẻ đến hạn hôm nay hoặc hoàn thành phiên -->
      <div
        v-if="flipCompleted || !currentFlipCard"
        class="rounded-3xl border border-emerald-200 bg-white p-10 text-center shadow-sm dark:border-emerald-900/50 dark:bg-slate-900"
      >
        <Trophy class="mx-auto mb-3 h-12 w-12 text-amber-500" />
        <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">
          {{
            flipSessionReviewed > 0
              ? 'Hoàn thành xuất sắc phiên ôn tập!'
              : 'Chúc mừng! Bạn đã ôn hết thẻ đến hạn hôm nay!'
          }}
        </h2>
        <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
          <template v-if="flipSessionReviewed > 0">
            Bạn đã ôn <strong>{{ flipSessionReviewed }}</strong> thẻ và tích lũy thêm
            <span class="font-bold text-indigo-600 dark:text-indigo-400">+{{ flipSessionXp }} điểm XP</span>.
          </template>
          <template v-else>
            Tất cả {{ allCards.length }} thẻ trong bộ này đều đã được lên lịch cho những ngày tới. Bạn vẫn có thể ôn lại toàn bộ thẻ bất cứ lúc nào!
          </template>
        </p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
            @click="restartFlip(true)"
          >
            <RotateCcw class="h-4 w-4" /> Ôn tập lại toàn bộ thẻ trong bộ
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            @click="switchMode('quiz')"
          >
            <Zap class="h-4 w-4 text-amber-500" /> Thử Trắc nghiệm ngay
          </button>
        </div>
      </div>

      <div v-else class="space-y-5">
        <!-- Thẻ lật 3D -->
        <div
          class="perspective-1000 mx-auto h-80 w-full max-w-2xl cursor-pointer select-none sm:h-96"
          @click="toggleFlipCard"
        >
          <div
            class="preserve-3d relative h-full w-full transition-transform duration-500"
            :class="{ 'rotate-y-180': isFlipped }"
          >
            <!-- Mặt trước -->
            <div
              class="backface-hidden absolute inset-0 flex flex-col items-center justify-between rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none"
            >
              <div class="flex w-full items-center justify-between text-xs font-semibold text-slate-400">
                <span>MẶT TRƯỚC · TỪ VỰNG</span>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-indigo-600 transition hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
                  @click.stop="speakEnglish(currentFlipCard.front_text)"
                >
                  <Volume2 class="h-4 w-4" /> Phát âm (phím R)
                </button>
              </div>

              <div class="space-y-2 text-center">
                <p class="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                  {{ currentFlipCard.front_text }}
                </p>
                <p v-if="currentFlipCard.phonetic" class="font-mono text-base text-slate-500 dark:text-slate-400">
                  {{ currentFlipCard.phonetic }}
                </p>
              </div>

              <span class="text-xs font-medium text-slate-400">
                Nhấn thẻ hoặc phím <kbd class="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">Phím cách</kbd> để lật xem nghĩa
              </span>
            </div>

            <!-- Mặt sau -->
            <div
              class="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-between rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-8 shadow-xl dark:border-indigo-900/60 dark:from-indigo-950/40 dark:to-slate-900"
            >
              <div class="flex w-full items-center justify-between text-xs font-semibold text-indigo-500">
                <span>MẶT SAU · Ý NGHĨA</span>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-300"
                  @click.stop="speakEnglish(currentFlipCard.front_text)"
                >
                  <Volume2 class="h-4 w-4" /> Nghe lại
                </button>
              </div>

              <div class="max-w-lg space-y-3 text-center">
                <p class="text-2xl font-extrabold text-indigo-700 sm:text-3xl dark:text-indigo-300">
                  {{ currentFlipCard.back_text }}
                </p>
                <p
                  v-if="currentFlipCard.example_sentence"
                  class="rounded-2xl bg-white/80 p-3.5 text-sm italic text-slate-600 dark:bg-slate-800/80 dark:text-slate-300"
                >
                  "{{ currentFlipCard.example_sentence }}"
                </p>
              </div>

              <span class="text-xs font-medium text-slate-400">
                Chọn mức độ ghi nhớ bên dưới (phím 1 - 4)
              </span>
            </div>
          </div>
        </div>

        <!-- 4 nút chấm điểm SM-2 -->
        <div v-if="isFlipped" class="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            :disabled="flipSubmitting"
            class="flex flex-col items-center rounded-2xl border border-rose-200 bg-rose-50 px-3 py-3 text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            @click="gradeFlipCard(1)"
          >
            <span class="text-sm font-extrabold">[1] Quên</span>
            <span class="mt-0.5 text-[11px] opacity-80">
              {{ predictNextInterval(currentFlipCard, 1) }}
            </span>
          </button>

          <button
            type="button"
            :disabled="flipSubmitting"
            class="flex flex-col items-center rounded-2xl border border-amber-200 bg-amber-50 px-3 py-3 text-amber-700 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300"
            @click="gradeFlipCard(3)"
          >
            <span class="text-sm font-extrabold">[2] Khó</span>
            <span class="mt-0.5 text-[11px] opacity-80">
              {{ predictNextInterval(currentFlipCard, 3) }}
            </span>
          </button>

          <button
            type="button"
            :disabled="flipSubmitting"
            class="flex flex-col items-center rounded-2xl border border-indigo-200 bg-indigo-50 px-3 py-3 text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
            @click="gradeFlipCard(4)"
          >
            <span class="text-sm font-extrabold">[3] Nhớ</span>
            <span class="mt-0.5 text-[11px] opacity-80">
              {{ predictNextInterval(currentFlipCard, 4) }}
            </span>
          </button>

          <button
            type="button"
            :disabled="flipSubmitting"
            class="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            @click="gradeFlipCard(5)"
          >
            <span class="text-sm font-extrabold">[4] Dễ (+15 XP)</span>
            <span class="mt-0.5 text-[11px] opacity-80">
              {{ predictNextInterval(currentFlipCard, 5) }}
            </span>
          </button>
        </div>
      </div>
    </section>

    <!-- ===================================== -->
    <!-- CHẾ ĐỘ 2: TRẮC NGHIỆM NHANH -->
    <!-- ===================================== -->
    <section v-else-if="activeMode === 'quiz'" class="mx-auto max-w-2xl space-y-5">
      <div
        v-if="quizInsufficientMsg"
        class="rounded-3xl border border-amber-200 bg-white p-10 text-center shadow-sm dark:border-amber-900/50 dark:bg-slate-900"
      >
        <AlertCircle class="mx-auto mb-3 h-11 w-11 text-amber-500" />
        <h2 class="text-lg font-extrabold text-slate-900 dark:text-white">
          Chưa đủ số thẻ cho Trắc nghiệm nhanh
        </h2>
        <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">{{ quizInsufficientMsg }}</p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <router-link
            v-if="!isAllDecks"
            :to="`/decks/${deckId}`"
            class="rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Thêm thẻ vào bộ
          </router-link>
          <button
            type="button"
            class="rounded-2xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            @click="switchMode('flip')"
          >
            Quay lại Lật thẻ 3D
          </button>
        </div>
      </div>

      <div
        v-else-if="quizFinished"
        class="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <Trophy class="mx-auto mb-3 h-12 w-12 text-amber-500" />
        <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">
          Hoàn thành Trắc nghiệm nhanh!
        </h2>
        <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Trả lời đúng <strong>{{ quizCorrectCount }}/{{ quizQuestions.length }}</strong> câu · Chuỗi
          đúng tối đa <strong>x{{ Math.max(1, quizMaxCombo) }}</strong> · Cộng
          <strong class="text-indigo-600 dark:text-indigo-400">+{{ quizScoreXp }} điểm XP</strong>
        </p>
        <button
          type="button"
          class="mt-6 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white hover:bg-indigo-700"
          @click="startQuiz"
        >
          <RotateCcw class="h-4 w-4" /> Chơi lại Trắc nghiệm
        </button>
      </div>

      <div
        v-else-if="currentQuiz"
        class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="mb-4 flex items-center justify-between text-xs font-bold">
          <span class="text-slate-500">Câu {{ quizIndex + 1 }}/{{ quizQuestions.length }}</span>
          <div class="flex items-center gap-2">
            <span
              v-if="quizCombo >= 2"
              class="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300"
            >
              <Flame class="h-3.5 w-3.5" /> Chuỗi đúng x{{ Math.min(3, quizCombo) }}
            </span>
            <span class="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
              <Sparkles class="h-3.5 w-3.5" /> +{{ quizScoreXp }} XP
            </span>
          </div>
        </div>

        <div class="mb-6 space-y-1">
          <div class="flex justify-between text-[11px] font-semibold text-slate-400">
            <span>Thời gian phản xạ</span>
            <span>{{ quizTimeLeft.toFixed(1) }} giây</span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              class="h-full rounded-full transition-all duration-100"
              :class="quizTimeLeft <= 3 ? 'bg-rose-500' : 'bg-indigo-600'"
              :style="{ width: `${(quizTimeLeft / 10) * 100}%` }"
            />
          </div>
        </div>

        <div class="mb-7 text-center">
          <button
            type="button"
            class="mb-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300"
            @click="speakEnglish(currentQuiz.card.front_text)"
          >
            <Volume2 class="h-3.5 w-3.5" /> Nghe phát âm
          </button>
          <h2 class="text-3xl font-extrabold text-slate-900 dark:text-white">
            {{ currentQuiz.card.front_text }}
          </h2>
          <p v-if="currentQuiz.card.phonetic" class="mt-1 font-mono text-sm text-slate-400">
            {{ currentQuiz.card.phonetic }}
          </p>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <button
            v-for="option in currentQuiz.options"
            :key="option"
            type="button"
            :disabled="quizAnswered"
            class="rounded-2xl border p-4 text-left text-sm font-bold transition"
            :class="
              !quizAnswered
                ? 'border-slate-200 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-indigo-500'
                : option === currentQuiz.card.back_text
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : option === quizSelectedOption
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200 bg-slate-50 opacity-50 dark:border-slate-800 dark:bg-slate-800'
            "
            @click="selectQuizOption(option)"
          >
            {{ option }}
          </button>
        </div>
      </div>
    </section>

    <!-- ===================================== -->
    <!-- CHẾ ĐỘ 3: LUYỆN GÕ CHÍNH TẢ -->
    <!-- ===================================== -->
    <section v-else-if="activeMode === 'typing'" class="mx-auto max-w-2xl space-y-5">
      <div
        v-if="typingFinished"
        class="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <CheckCircle2 class="mx-auto mb-3 h-12 w-12 text-emerald-500" />
        <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">
          Hoàn thành Luyện gõ chính tả!
        </h2>
        <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Gõ chính xác <strong>{{ typingCorrectCount }}/{{ typingCards.length }}</strong> từ · Cộng
          <strong class="text-indigo-600 dark:text-indigo-400">
            +{{ typingCorrectCount * 12 }} điểm XP
          </strong>
        </p>
        <button
          type="button"
          class="mt-6 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white hover:bg-indigo-700"
          @click="startTyping"
        >
          <RotateCcw class="h-4 w-4" /> Luyện tập lại
        </button>
      </div>

      <div
        v-else-if="currentTypingCard"
        class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="mb-5 flex items-center justify-between text-xs font-bold text-slate-500">
          <span>Từ {{ typingIndex + 1 }}/{{ typingCards.length }}</span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
              @click="speakEnglish(currentTypingCard.front_text)"
            >
              <Volume2 class="h-4 w-4" /> Nghe lại (Alt+S)
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-200 px-3 py-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
              @click="typingShowHint = !typingShowHint"
            >
              {{ typingShowHint ? 'Ẩn gợi ý' : 'Xem gợi ý' }}
            </button>
          </div>
        </div>

        <div class="mb-6 space-y-2 text-center">
          <span class="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Nghĩa tiếng Việt
          </span>
          <p class="text-2xl font-extrabold text-slate-900 dark:text-white">
            {{ currentTypingCard.back_text }}
          </p>
          <p v-if="typingShowHint" class="font-mono text-xs text-indigo-600 dark:text-indigo-400">
            Gợi ý: {{ currentTypingCard.front_text.slice(0, 2) }}...
            {{ currentTypingCard.phonetic }}
          </p>
        </div>

        <form class="space-y-4" @submit.prevent="typingChecked ? nextTypingCard() : submitTypingAnswer()">
          <input
            v-model="typingInput"
            type="text"
            :readonly="typingChecked"
            autofocus
            placeholder="Gõ chính xác từ tiếng Anh rồi nhấn Enter..."
            class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-center text-lg font-bold tracking-wide outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />

          <div
            v-if="typingChecked"
            class="rounded-2xl border p-4 text-center"
            :class="
              typingIsCorrect
                ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40'
                : 'border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40'
            "
          >
            <p class="mb-2 text-xs font-bold text-slate-500 uppercase">So sánh từng ký tự:</p>
            <div class="flex flex-wrap justify-center gap-0.5 font-mono text-xl font-extrabold">
              <span
                v-for="(item, idx) in typingDiff"
                :key="idx"
                :class="item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 underline dark:text-rose-400'"
              >
                {{ item.char }}
              </span>
            </div>
            <p v-if="!typingIsCorrect" class="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
              Đáp án đúng:
              <span class="text-emerald-600 dark:text-emerald-400">{{ currentTypingCard.front_text }}</span>
            </p>
          </div>

          <button
            type="submit"
            class="w-full rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-700"
          >
            {{ typingChecked ? 'Từ tiếp theo →' : 'Kiểm tra chính tả' }}
          </button>
        </form>
      </div>
    </section>

    <!-- ===================================== -->
    <!-- CHẾ ĐỘ 4: GHÉP THẺ TỐC ĐỘ -->
    <!-- ===================================== -->
    <section v-else-if="activeMode === 'match'" class="space-y-5">
      <div
        v-if="matchInsufficientMsg"
        class="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-white p-10 text-center shadow-sm dark:border-amber-900/50 dark:bg-slate-900"
      >
        <AlertCircle class="mx-auto mb-3 h-11 w-11 text-amber-500" />
        <h2 class="text-lg font-extrabold text-slate-900 dark:text-white">
          Chưa đủ số thẻ để ghép cặp
        </h2>
        <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">{{ matchInsufficientMsg }}</p>
        <button
          type="button"
          class="mt-6 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
          @click="switchMode('flip')"
        >
          Quay lại Lật thẻ 3D
        </button>
      </div>

      <template v-else>
        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center gap-4 text-sm font-bold">
            <span class="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
              <Clock class="h-4 w-4" /> {{ matchElapsed.toFixed(1) }} giây
            </span>
            <span
              v-if="matchPersonalBest !== null"
              class="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400"
            >
              <Trophy class="h-4 w-4" /> Kỷ lục: {{ matchPersonalBest.toFixed(1) }} giây
            </span>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            @click="startMatchGame"
          >
            <RotateCcw class="h-3.5 w-3.5" /> Trộn lại thẻ
          </button>
        </div>

        <div
          v-if="matchFinished"
          class="rounded-3xl border border-emerald-200 bg-white p-10 text-center shadow-sm dark:border-emerald-900/50 dark:bg-slate-900"
        >
          <Trophy class="mx-auto mb-3 h-12 w-12 text-amber-500" />
          <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white">
            Ghép thẻ hoàn tất trong {{ matchElapsed.toFixed(1) }} giây!
          </h2>
          <p v-if="matchNewRecord" class="mt-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            🎉 Chúc mừng! Kỷ lục cá nhân mới!
          </p>
          <button
            type="button"
            class="mt-6 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white hover:bg-indigo-700"
            @click="startMatchGame"
          >
            <RotateCcw class="h-4 w-4" /> Chơi ván mới
          </button>
        </div>

        <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          <button
            v-for="tile in matchTiles"
            :key="tile.uid"
            type="button"
            :disabled="tile.matched"
            class="flex min-h-24 items-center justify-center rounded-2xl border p-4 text-center text-sm font-bold transition-all"
            :class="
              tile.matched
                ? 'scale-95 border-emerald-300 bg-emerald-50/70 text-emerald-600 opacity-30 dark:border-emerald-800 dark:bg-emerald-950/30'
                : mismatchTileIds.includes(tile.uid)
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : selectedTileIds.includes(tile.uid)
                    ? 'scale-[1.02] border-indigo-500 bg-indigo-50 text-indigo-700 shadow-md dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-600'
            "
            @click="handleSelectMatchTile(tile)"
          >
            {{ tile.text }}
          </button>
        </div>
      </template>
    </section>
  </main>
</template>
