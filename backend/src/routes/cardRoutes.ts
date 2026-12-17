import { Router } from 'express';
import { deleteCard, reviewCard, updateCard } from '../controllers/cardController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.put('/:id', updateCard);
router.delete('/:id', deleteCard);
router.post('/:id/review', reviewCard);

export default router;
