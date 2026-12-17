import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';
import { applyStudyProgress } from '../utils/gamification';

async function verifyDeckOwnership(deckId: number, userId: number): Promise<boolean> {
  const res = await pool.query(
    'SELECT id FROM decks WHERE id = $1 AND user_id = $2',
    [deckId, userId]
  );
  return res.rows.length > 0;
}

export async function getCardsByDeck(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const deckId = Number(req.params.deckId);

    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const owned = await verifyDeckOwnership(deckId, userId);
    if (!owned) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ.' });
      return;
    }

    const result = await pool.query(
      `SELECT id, deck_id, front_text, back_text, phonetic, example_sentence,
              repetitions, interval, ease_factor, next_review, created_at
       FROM flashcards
       WHERE deck_id = $1
       ORDER BY created_at DESC, id DESC`,
      [deckId]
    );

    res.json({ cards: result.rows });
  } catch (err) {
    console.error('Get cards error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi tải danh sách thẻ.' });
  }
}

export async function createCard(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const deckId = Number(req.params.deckId);
    const { front_text, back_text, phonetic, example_sentence } = req.body as {
      front_text?: string;
      back_text?: string;
      phonetic?: string;
      example_sentence?: string;
    };

    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const owned = await verifyDeckOwnership(deckId, userId);
    if (!owned) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ.' });
      return;
    }

    const front = front_text?.trim();
    const back = back_text?.trim();
    if (!front || !back) {
      res.status(400).json({ message: 'Từ vựng và nghĩa tiếng Việt không được để trống.' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO flashcards (deck_id, front_text, back_text, phonetic, example_sentence)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [deckId, front, back, phonetic?.trim() || '', example_sentence?.trim() || '']
    );

    res.status(201).json({ card: result.rows[0] });
  } catch (err) {
    console.error('Create card error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi tạo thẻ.' });
  }
}

export async function bulkCreateCards(req: AuthRequest, res: Response): Promise<void> {
  const client = await pool.connect();
  try {
    const userId = req.user!.id;
    const deckId = Number(req.params.deckId);
    const { cards } = req.body as {
      cards?: Array<{
        front_text?: string;
        back_text?: string;
        phonetic?: string;
        example_sentence?: string;
      }>;
    };

    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const owned = await verifyDeckOwnership(deckId, userId);
    if (!owned) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ.' });
      return;
    }

    if (!Array.isArray(cards) || cards.length === 0) {
      res.status(400).json({ message: 'Danh sách thẻ nhập hàng loạt không hợp lệ.' });
      return;
    }

    const validCards = cards
      .map((c) => ({
        front: c.front_text?.trim() || '',
        back: c.back_text?.trim() || '',
        phonetic: c.phonetic?.trim() || '',
        example: c.example_sentence?.trim() || '',
      }))
      .filter((c) => c.front.length > 0 && c.back.length > 0);

    if (validCards.length === 0) {
      res.status(400).json({ message: 'Không có thẻ hợp lệ nào để thêm.' });
      return;
    }

    await client.query('BEGIN');
    const inserted = [];
    for (const card of validCards) {
      const insertRes = await client.query(
        `INSERT INTO flashcards (deck_id, front_text, back_text, phonetic, example_sentence)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [deckId, card.front, card.back, card.phonetic, card.example]
      );
      inserted.push(insertRes.rows[0]);
    }
    await client.query('COMMIT');

    res.status(201).json({
      count: inserted.length,
      cards: inserted,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Bulk create cards error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi nhập thẻ hàng loạt.' });
  } finally {
    client.release();
  }
}

export async function updateCard(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const cardId = Number(req.params.id);
    const { front_text, back_text, phonetic, example_sentence } = req.body as {
      front_text?: string;
      back_text?: string;
      phonetic?: string;
      example_sentence?: string;
    };

    if (!Number.isInteger(cardId)) {
      res.status(400).json({ message: 'ID thẻ không hợp lệ.' });
      return;
    }

    const front = front_text?.trim();
    const back = back_text?.trim();
    if (!front || !back) {
      res.status(400).json({ message: 'Từ vựng và nghĩa tiếng Việt không được để trống.' });
      return;
    }

    const result = await pool.query(
      `UPDATE flashcards f
       SET front_text = $1,
           back_text = $2,
           phonetic = $3,
           example_sentence = $4
       FROM decks d
       WHERE f.id = $5 AND f.deck_id = d.id AND d.user_id = $6
       RETURNING f.*`,
      [front, back, phonetic?.trim() || '', example_sentence?.trim() || '', cardId, userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy thẻ để cập nhật.' });
      return;
    }

    res.json({ card: result.rows[0] });
  } catch (err) {
    console.error('Update card error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi cập nhật thẻ.' });
  }
}

export async function deleteCard(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const cardId = Number(req.params.id);

    if (!Number.isInteger(cardId)) {
      res.status(400).json({ message: 'ID thẻ không hợp lệ.' });
      return;
    }

    const result = await pool.query(
      `DELETE FROM flashcards f
       USING decks d
       WHERE f.id = $1 AND f.deck_id = d.id AND d.user_id = $2
       RETURNING f.id`,
      [cardId, userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy thẻ để xóa.' });
      return;
    }

    res.json({ message: 'Đã xóa thẻ thành công.', id: cardId });
  } catch (err) {
    console.error('Delete card error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi xóa thẻ.' });
  }
}

export async function getStudyCards(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const rawDeckId = req.params.deckId;
    const loadAll = req.query.all === 'true';

    if (rawDeckId === 'all') {
      const result = await pool.query(
        `SELECT f.*, d.title AS deck_title, d.accent_color
         FROM flashcards f
         INNER JOIN decks d ON f.deck_id = d.id
         WHERE d.user_id = $1
           ${loadAll ? '' : 'AND f.next_review <= NOW()'}
         ORDER BY f.next_review ASC, f.id ASC`,
        [userId]
      );
      res.json({ cards: result.rows });
      return;
    }

    const deckId = Number(rawDeckId);
    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const owned = await verifyDeckOwnership(deckId, userId);
    if (!owned) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ.' });
      return;
    }

    const result = await pool.query(
      `SELECT f.*
       FROM flashcards f
       WHERE f.deck_id = $1
         ${loadAll ? '' : 'AND f.next_review <= NOW()'}
       ORDER BY f.next_review ASC, f.id ASC`,
      [deckId]
    );

    res.json({ cards: result.rows });
  } catch (err) {
    console.error('Get study cards error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi tải thẻ luyện tập.' });
  }
}

export async function reviewCard(req: AuthRequest, res: Response): Promise<void> {
  const client = await pool.connect();
  try {
    const userId = req.user!.id;
    const cardId = Number(req.params.id);
    const { quality } = req.body as { quality?: number };

    const q = Number(quality);
    if (!Number.isInteger(cardId) || ![1, 3, 4, 5].includes(q)) {
      res.status(400).json({ message: 'Chất lượng đánh giá không hợp lệ (1, 3, 4 hoặc 5).' });
      return;
    }

    await client.query('BEGIN');

    const cardRes = await client.query<{
      id: number;
      repetitions: number;
      interval: number;
      ease_factor: number;
    }>(
      `SELECT f.id, f.repetitions, f.interval, f.ease_factor
       FROM flashcards f
       INNER JOIN decks d ON f.deck_id = d.id
       WHERE f.id = $1 AND d.user_id = $2
       FOR UPDATE`,
      [cardId, userId]
    );

    const card = cardRes.rows[0];
    if (!card) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'Không tìm thấy thẻ để chấm điểm.' });
      return;
    }

    let repetitions = card.repetitions;
    let interval = card.interval;
    let easeFactor = card.ease_factor;

    if (q < 3) {
      repetitions = 0;
      interval = 1;
    } else {
      if (repetitions === 0) {
        interval = 1;
      } else if (repetitions === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * easeFactor);
      }
      repetitions += 1;
    }

    easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    if (easeFactor < 1.3) {
      easeFactor = 1.3;
    }

    const updatedCardRes = await client.query(
      `UPDATE flashcards
       SET repetitions = $1,
           interval = $2,
           ease_factor = $3,
           next_review = NOW() + ($4 || ' days')::INTERVAL
       WHERE id = $5
       RETURNING *`,
      [repetitions, interval, Number(easeFactor.toFixed(2)), String(interval), cardId]
    );

    const xpEarned = q === 5 ? 15 : 10;
    const progress = await applyStudyProgress(client, userId, 1, xpEarned);

    await client.query('COMMIT');

    res.json({
      card: updatedCardRes.rows[0],
      xpEarned,
      user: progress,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Review card error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi lưu kết quả ôn tập.' });
  } finally {
    client.release();
  }
}
