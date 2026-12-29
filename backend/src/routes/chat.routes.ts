import { Router } from 'express';
import {
  createConversation,
  createConversationSchema,
  deleteConversation,
  getConversationById,
  listCategories,
  listConversations,
  renameConversation,
  renameConversationSchema,
  sendMessageSchema,
  streamChatMessage,
} from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/auth.js';
import { chatLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/categories', listCategories);

router.use(authenticate);

router.get('/conversations', listConversations);
router.post('/conversations', validateBody(createConversationSchema), createConversation);
router.get('/conversations/:id', getConversationById);
router.patch(
  '/conversations/:id',
  validateBody(renameConversationSchema),
  renameConversation
);
router.delete('/conversations/:id', deleteConversation);

router.post('/stream', chatLimiter, validateBody(sendMessageSchema), streamChatMessage);

export default router;
