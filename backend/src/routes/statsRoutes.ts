import { Router } from 'express';
import { addBonusXp, getStatsOverview } from '../controllers/statsController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/overview', getStatsOverview);
router.post('/bonus-xp', addBonusXp);

export default router;
