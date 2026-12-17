import { Router } from 'express';
import { getMe, login, register, updateDailyGoal } from '../controllers/authController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, getMe);
router.put('/goal', authenticateToken, updateDailyGoal);

export default router;
