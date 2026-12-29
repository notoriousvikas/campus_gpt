import { Router } from 'express';
import {
  createFaq,
  deleteFaq,
  faqSchema,
  indexFaq,
  listFaqs,
  updateFaq,
} from '../controllers/faq.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', listFaqs);
router.post('/', validateBody(faqSchema), createFaq);
router.put('/:id', validateBody(faqSchema), updateFaq);
router.post('/:id/index', indexFaq);
router.delete('/:id', deleteFaq);

export default router;
