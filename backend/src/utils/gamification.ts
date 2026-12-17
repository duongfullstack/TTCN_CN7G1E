import { PoolClient } from 'pg';

export function getLevelTitle(level: number): string {
  if (level <= 1) return 'Tân binh Từ vựng';
  if (level === 2) return 'Người Khám phá';
  if (level === 3) return 'Chiến binh Ghi nhớ';
  if (level === 4) return 'Học giả Bền bỉ';
  if (level === 5) return 'Bậc thầy Ngôn ngữ';
  return 'Huyền thoại FlashLearn';
}

export interface UpdatedUserProgress {
  xp: number;
  level: number;
  level_title: string;
  streak_count: number;
  daily_goal: number;
  today_reviewed: number;
}

export async function applyStudyProgress(
  client: PoolClient,
  userId: number,
  cardsDelta: number,
  xpDelta: number
): Promise<UpdatedUserProgress> {
  const safeCards = Math.max(0, Math.floor(cardsDelta));
  const safeXp = Math.max(0, Math.floor(xpDelta));

  const logResult = await client.query<{ cards_reviewed: number }>(
    `INSERT INTO study_logs (user_id, study_date, cards_reviewed, xp_earned)
     VALUES ($1, CURRENT_DATE, $2, $3)
     ON CONFLICT (user_id, study_date)
     DO UPDATE SET
       cards_reviewed = study_logs.cards_reviewed + EXCLUDED.cards_reviewed,
       xp_earned = study_logs.xp_earned + EXCLUDED.xp_earned
     RETURNING cards_reviewed`,
    [userId, safeCards, safeXp]
  );

  const userResult = await client.query<{
    xp: number;
    streak_count: number;
    daily_goal: number;
    last_date: string | null;
    today_date: string;
    yesterday_date: string;
  }>(
    `SELECT
       xp,
       streak_count,
       daily_goal,
       TO_CHAR(last_study_date, 'YYYY-MM-DD') AS last_date,
       TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AS today_date,
       TO_CHAR(CURRENT_DATE - 1, 'YYYY-MM-DD') AS yesterday_date
     FROM users
     WHERE id = $1
     FOR UPDATE`,
    [userId]
  );

  const currentUser = userResult.rows[0];
  if (!currentUser) {
    throw new Error('User not found');
  }

  let newStreak = currentUser.streak_count;
  if (currentUser.last_date === currentUser.today_date) {
    newStreak = Math.max(currentUser.streak_count, 1);
  } else if (currentUser.last_date === currentUser.yesterday_date) {
    newStreak = currentUser.streak_count + 1;
  } else {
    newStreak = 1;
  }

  const newXp = currentUser.xp + safeXp;
  const newLevel = Math.floor(newXp / 100) + 1;

  await client.query(
    `UPDATE users
     SET xp = $1,
         level = $2,
         streak_count = $3,
         last_study_date = CURRENT_DATE
     WHERE id = $4`,
    [newXp, newLevel, newStreak, userId]
  );

  return {
    xp: newXp,
    level: newLevel,
    level_title: getLevelTitle(newLevel),
    streak_count: newStreak,
    daily_goal: currentUser.daily_goal,
    today_reviewed: Number(logResult.rows[0]?.cards_reviewed ?? 0),
  };
}
