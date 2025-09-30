import express from 'express';
import {
  createPoll,
  getAllPolls,
  getPollById,
  getPollByShareToken,
  vote,
  getPollResults,
  getPollVotesDetails,
  deletePoll,
  updatePollStatus
} from '../controllers/pollController';
import { auth } from '../middleware/auth';
const router = express.Router();
router.get('/share/:token', getPollByShareToken);
router.post('/share/:token/vote', vote);
router.get('/share/:token/results', getPollResults);
router.use(auth);
router.post('/', createPoll);
router.get('/', getAllPolls);
router.get('/:id', getPollById);
router.post('/:pollId/vote', vote);
router.get('/:id/results', getPollResults);
router.get('/:id/votes-details', getPollVotesDetails);
router.delete('/:id', deletePoll);
router.patch('/:id/status', updatePollStatus);
export default router;
