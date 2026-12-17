import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';

export async function getDecks(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const result = await pool.query(
      `SELECT
         d.id,
         d.user_id,
         d.title,
         d.description,
         d.category,
         d.accent_color,
         d.created_at,
         COUNT(f.id)::INT AS total_cards,
         COUNT(f.id) FILTER (WHERE f.next_review <= NOW())::INT AS due_cards,
         COUNT(f.id) FILTER (WHERE f.interval >= 7)::INT AS mastered_cards
       FROM decks d
       LEFT JOIN flashcards f ON f.deck_id = d.id
       WHERE d.user_id = $1
       GROUP BY d.id
       ORDER BY d.created_at DESC, d.id DESC`,
      [userId]
    );

    const decks = result.rows.map((deck) => ({
      ...deck,
      mastery_percent:
        deck.total_cards > 0
          ? Math.round((Number(deck.mastered_cards) / Number(deck.total_cards)) * 100)
          : 0,
    }));

    res.json({ decks });
  } catch (err) {
    console.error('Get decks error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi lấy danh sách bộ thẻ.' });
  }
}

export async function getDeckById(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const deckId = Number(req.params.id);

    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const result = await pool.query(
      `SELECT
         d.id,
         d.user_id,
         d.title,
         d.description,
         d.category,
         d.accent_color,
         d.created_at,
         COUNT(f.id)::INT AS total_cards,
         COUNT(f.id) FILTER (WHERE f.next_review <= NOW())::INT AS due_cards,
         COUNT(f.id) FILTER (WHERE f.interval >= 7)::INT AS mastered_cards
       FROM decks d
       LEFT JOIN flashcards f ON f.deck_id = d.id
       WHERE d.id = $1 AND d.user_id = $2
       GROUP BY d.id`,
      [deckId, userId]
    );

    const deck = result.rows[0];
    if (!deck) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ.' });
      return;
    }

    res.json({
      deck: {
        ...deck,
        mastery_percent:
          deck.total_cards > 0
            ? Math.round((Number(deck.mastered_cards) / Number(deck.total_cards)) * 100)
            : 0,
      },
    });
  } catch (err) {
    console.error('Get deck error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi lấy chi tiết bộ thẻ.' });
  }
}

export async function createDeck(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const { title, description, category, accent_color } = req.body as {
      title?: string;
      description?: string;
      category?: string;
      accent_color?: string;
    };

    const cleanTitle = title?.trim();
    if (!cleanTitle) {
      res.status(400).json({ message: 'Tên bộ thẻ không được để trống.' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO decks (user_id, title, description, category, accent_color)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        userId,
        cleanTitle,
        description?.trim() || '',
        category?.trim() || 'Tiếng Anh',
        accent_color?.trim() || '#6366f1',
      ]
    );

    res.status(201).json({
      deck: {
        ...result.rows[0],
        total_cards: 0,
        due_cards: 0,
        mastered_cards: 0,
        mastery_percent: 0,
      },
    });
  } catch (err) {
    console.error('Create deck error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi tạo bộ thẻ.' });
  }
}

export async function updateDeck(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const deckId = Number(req.params.id);
    const { title, description, category, accent_color } = req.body as {
      title?: string;
      description?: string;
      category?: string;
      accent_color?: string;
    };

    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const cleanTitle = title?.trim();
    if (!cleanTitle) {
      res.status(400).json({ message: 'Tên bộ thẻ không được để trống.' });
      return;
    }

    const result = await pool.query(
      `UPDATE decks
       SET title = $1,
           description = $2,
           category = $3,
           accent_color = $4
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [
        cleanTitle,
        description?.trim() ?? '',
        category?.trim() || 'Tiếng Anh',
        accent_color?.trim() || '#6366f1',
        deckId,
        userId,
      ]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ để cập nhật.' });
      return;
    }

    res.json({ deck: result.rows[0] });
  } catch (err) {
    console.error('Update deck error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi cập nhật bộ thẻ.' });
  }
}

export async function deleteDeck(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;
    const deckId = Number(req.params.id);

    if (!Number.isInteger(deckId)) {
      res.status(400).json({ message: 'ID bộ thẻ không hợp lệ.' });
      return;
    }

    const result = await pool.query(
      `DELETE FROM decks WHERE id = $1 AND user_id = $2 RETURNING id`,
      [deckId, userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ message: 'Không tìm thấy bộ thẻ để xóa.' });
      return;
    }

    res.json({ message: 'Đã xóa bộ thẻ thành công.', id: deckId });
  } catch (err) {
    console.error('Delete deck error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi xóa bộ thẻ.' });
  }
}
