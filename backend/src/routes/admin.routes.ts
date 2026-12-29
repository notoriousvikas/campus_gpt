import { Router } from 'express';
import {
  getDashboardOverview,
  getRetrievalLogById,
  getRetrievalLogs,
  getUnansweredQuestions,
} from '../controllers/admin.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/overview', getDashboardOverview);
router.get('/unanswered', getUnansweredQuestions);
router.get('/retrieval-logs', getRetrievalLogs);
router.get('/retrieval-logs/:id', getRetrievalLogById);

export default router;
