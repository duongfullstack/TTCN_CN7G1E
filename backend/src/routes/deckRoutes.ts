import { Router } from 'express';
import {
  createDeck,
  deleteDeck,
  getDeckById,
  getDecks,
  updateDeck,
} from '../controllers/deckController';
import {
  bulkCreateCards,
  createCard,
  getCardsByDeck,
  getStudyCards,
} from '../controllers/cardController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticateToken);

router.get('/', getDecks);
router.post('/', createDeck);
router.get('/:deckId/study', getStudyCards);
router.get('/:deckId/cards', getCardsByDeck);
router.post('/:deckId/cards', createCard);
router.post('/:deckId/cards/bulk', bulkCreateCards);
router.get('/:id', getDeckById);
router.put('/:id', updateDeck);
router.delete('/:id', deleteDeck);

export default router;
