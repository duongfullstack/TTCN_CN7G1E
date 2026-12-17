export interface User {
  id: number;
  username: string;
  email: string;
  xp: number;
  level: number;
  level_title: string;
  streak_count: number;
  last_study_date: string | null;
  daily_goal: number;
  today_reviewed: number;
  created_at?: string;
}

export interface Deck {
  id: number;
  user_id: number;
  title: string;
  description: string;
  category: string;
  accent_color: string;
  created_at: string;
  total_cards: number;
  due_cards: number;
  mastered_cards: number;
  mastery_percent: number;
}

export interface Flashcard {
  id: number;
  deck_id: number;
  front_text: string;
  back_text: string;
  phonetic: string;
  example_sentence: string;
  repetitions: number;
  interval: number;
  ease_factor: number;
  next_review: string;
  created_at: string;
  deck_title?: string;
  accent_color?: string;
}

export interface HeatmapDay {
  date: string;
  cards_reviewed: number;
  xp_earned: number;
}

export interface StatsOverview {
  total_decks: number;
  total_cards: number;
  mastered_cards: number;
  due_cards: number;
  streak_count: number;
  xp: number;
  level: number;
  level_title: string;
  daily_goal: number;
  today_reviewed: number;
  today_xp: number;
  heatmap: HeatmapDay[];
}

export type ReviewQuality = 1 | 3 | 4 | 5;
