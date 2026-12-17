import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { AuthRequest, JWT_SECRET } from '../middleware/authMiddleware';
import { getLevelTitle } from '../utils/gamification';

interface DbUserRow {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  xp: number;
  level: number;
  streak_count: number;
  last_study_date: string | null;
  daily_goal: number;
  created_at: string;
}

function serializeUser(user: Omit<DbUserRow, 'password_hash'>, todayReviewed = 0) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    xp: user.xp,
    level: user.level,
    level_title: getLevelTitle(user.level),
    streak_count: user.streak_count,
    last_study_date: user.last_study_date,
    daily_goal: user.daily_goal,
    today_reviewed: todayReviewed,
    created_at: user.created_at,
  };
}

function createToken(user: { id: number; username: string; email: string }): string {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function getTodayReviewed(userId: number): Promise<number> {
  const res = await pool.query<{ cards_reviewed: number }>(
    `SELECT cards_reviewed FROM study_logs WHERE user_id = $1 AND study_date = CURRENT_DATE`,
    [userId]
  );
  return Number(res.rows[0]?.cards_reviewed ?? 0);
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { username, email, password } = req.body as {
      username?: string;
      email?: string;
      password?: string;
    };

    const cleanUsername = username?.trim();
    const cleanEmail = email?.trim().toLowerCase();

    if (!cleanUsername || !cleanEmail || !password) {
      res.status(400).json({ message: 'Vui lòng nhập đầy đủ username, email và mật khẩu.' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự.' });
      return;
    }

    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [cleanEmail, cleanUsername]
    );
    if (existing.rows.length > 0) {
      res.status(409).json({ message: 'Email hoặc tên người dùng đã tồn tại.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query<Omit<DbUserRow, 'password_hash'>>(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email, xp, level, streak_count,
                 TO_CHAR(last_study_date, 'YYYY-MM-DD') AS last_study_date,
                 daily_goal, created_at`,
      [cleanUsername, cleanEmail, passwordHash]
    );

    const newUser = result.rows[0];
    const token = createToken(newUser);
    res.status(201).json({
      token,
      user: serializeUser(newUser, 0),
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi đăng ký tài khoản.' });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    const cleanIdentifier = email?.trim().toLowerCase();
    if (!cleanIdentifier || !password) {
      res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu.' });
      return;
    }

    const result = await pool.query<DbUserRow>(
      `SELECT id, username, email, password_hash, xp, level, streak_count,
              TO_CHAR(last_study_date, 'YYYY-MM-DD') AS last_study_date,
              daily_goal, created_at
       FROM users
       WHERE LOWER(email) = $1 OR LOWER(username) = $1`,
      [cleanIdentifier]
    );

    const user = result.rows[0];
    if (!user) {
      res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác.' });
      return;
    }

    const todayReviewed = await getTodayReviewed(user.id);
    const token = createToken(user);

    res.json({
      token,
      user: serializeUser(user, todayReviewed),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi đăng nhập.' });
  }
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Chưa xác thực.' });
      return;
    }

    const result = await pool.query<Omit<DbUserRow, 'password_hash'>>(
      `SELECT id, username, email, xp, level, streak_count,
              TO_CHAR(last_study_date, 'YYYY-MM-DD') AS last_study_date,
              daily_goal, created_at
       FROM users
       WHERE id = $1`,
      [userId]
    );

    const user = result.rows[0];
    if (!user) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    const todayReviewed = await getTodayReviewed(userId);
    res.json({ user: serializeUser(user, todayReviewed) });
  } catch (err) {
    console.error('GetMe error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi lấy thông tin cá nhân.' });
  }
}

export async function updateDailyGoal(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { daily_goal } = req.body as { daily_goal?: number };

    const goal = Number(daily_goal);
    if (!Number.isInteger(goal) || goal < 5 || goal > 100) {
      res.status(400).json({ message: 'Mục tiêu ngày phải là số nguyên từ 5 đến 100.' });
      return;
    }

    const result = await pool.query<Omit<DbUserRow, 'password_hash'>>(
      `UPDATE users
       SET daily_goal = $1
       WHERE id = $2
       RETURNING id, username, email, xp, level, streak_count,
                 TO_CHAR(last_study_date, 'YYYY-MM-DD') AS last_study_date,
                 daily_goal, created_at`,
      [goal, userId]
    );

    const updatedUser = result.rows[0];
    if (!updatedUser) {
      res.status(404).json({ message: 'Không tìm thấy người dùng.' });
      return;
    }

    const todayReviewed = await getTodayReviewed(userId!);
    res.json({ user: serializeUser(updatedUser, todayReviewed) });
  } catch (err) {
    console.error('Update goal error:', err);
    res.status(500).json({ message: 'Lỗi máy chủ khi cập nhật mục tiêu ngày.' });
  }
}
