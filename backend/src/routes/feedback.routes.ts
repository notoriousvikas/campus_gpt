import { Router } from 'express';
import {
  feedbackSchema,
  listFeedback,
  submitFeedback,
} from '../controllers/feedback.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/', authenticate, validateBody(feedbackSchema), submitFeedback);
router.get('/', authenticate, requireAdmin, listFeedback);

export default router;
