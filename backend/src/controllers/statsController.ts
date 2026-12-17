import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';
import { applyStudyProgress, getLevelTitle } from '../utils/gamification';

export async function getStatsOverview(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;

    const userRes = await pool.query<{
      xp: number;
      level: number;
      streak_count: number;
      daily_goal: number;
      last_study_date: string | null;
    }>(
      `SELECT xp, level, streak_count, daily_goal,
              TO_CHAR(last_study_date, 'YYYY-MM-DD') AS last_study_date
       FROM users
       WHERE id = $1`,
      [userId]
    );

    const user = userRes.rows[0];
    if (!user) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    const deckCountRes = await pool.query<{ total_decks: string }>(
      `SELECT COUNT(*) AS total_decks FROM decks WHERE user_id = $1`,
      [userId]
    );

    const cardStatsRes = await pool.query<{
      total_cards: string;
      mastered_cards: string;
      due_cards: string;
    }>(
      `SELECT
         COUNT(f.id) AS total_cards,
         COUNT(f.id) FILTER (WHERE f.interval >= 7) AS mastered_cards,
         COUNT(f.id) FILTER (WHERE f.next_review <= NOW()) AS due_cards
       FROM flashcards f
       INNER JOIN decks d ON f.deck_id = d.id
       WHERE d.user_id = $1`,
      [userId]
    );

    const todayRes = await pool.query<{ cards_reviewed: number; xp_earned: number }>(
      `SELECT cards_reviewed, xp_earned
       FROM study_logs
       WHERE user_id = $1 AND study_date = CURRENT_DATE`,
      [userId]
    );

    const heatmapRes = await pool.query<{
      date: string;
      cards_reviewed: number;
      xp_earned: number;
    }>(
      `SELECT
         TO_CHAR(gs.day, 'YYYY-MM-DD') AS date,
         COALESCE(sl.cards_reviewed, 0)::INT AS cards_reviewed,
         COALESCE(sl.xp_earned, 0)::INT AS xp_earned
       FROM GENERATE_SERIES(CURRENT_DATE - 89, CURRENT_DATE, INTERVAL '1 day') AS gs(day)
       LEFT JOIN study_logs sl
         ON sl.user_id = $1 AND sl.study_date = gs.day::DATE
       ORDER BY gs.day ASC`,
      [userId]
    );

    const cardStats = cardStatsRes.rows[0];
    const todayLog = todayRes.rows[0];

    res.json({
      total_decks: Number(deckCountRes.rows[0]?.total_decks ?? 0),
      total_cards: Number(cardStats?.total_cards ?? 0),
      mastered_cards: Number(cardStats?.mastered_cards ?? 0),
      due_cards: Number(cardStats?.due_cards ?? 0),
      streak_count: user.streak_count,
      xp: user.xp,
      level: user.level,
      level_title: getLevelTitle(user.level),
      daily_goal: user.daily_goal,
      today_reviewed: Number(todayLog?.cards_reviewed ?? 0),
      today_xp: Number(todayLog?.xp_earned ?? 0),
      heatmap: heatmapRes.rows,
    });
  } catch (err) {
    console.error('Stats overview error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi tải thống kê.' });
  }
}

export async function addBonusXp(req: AuthRequest, res: Response): Promise<void> {
  const client = await pool.connect();
  try {
    const userId = req.user!.id;
    const { xp, cardsCount } = req.body as { xp?: number; cardsCount?: number };

    const xpAmount = Math.min(500, Math.max(0, Math.floor(Number(xp) || 0)));
    const cardsAmount = Math.min(200, Math.max(0, Math.floor(Number(cardsCount) || 0)));

    if (xpAmount === 0 && cardsAmount === 0) {
      res.status(400).json({ message: 'Giá trị XP hoặc số thẻ phải lớn hơn 0.' });
      return;
    }

    await client.query('BEGIN');
    const progress = await applyStudyProgress(client, userId, cardsAmount, xpAmount);
    await client.query('COMMIT');

    res.json({
      xpEarned: xpAmount,
      cardsLogged: cardsAmount,
      user: progress,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Bonus XP error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi cộng điểm thưởng.' });
  } finally {
    client.release();
  }
}
