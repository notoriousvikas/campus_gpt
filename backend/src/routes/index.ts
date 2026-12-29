import { Router } from 'express';
import { isDBReady } from '../config/db.js';
import { env, isGroqConfigured } from '../config/env.js';
import { getEmbeddingInfo } from '../rag/embeddings.js';
import authRoutes from './auth.routes.js';
import chatRoutes from './chat.routes.js';
import documentRoutes from './document.routes.js';
import faqRoutes from './faq.routes.js';
import feedbackRoutes from './feedback.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CampusGPT Backend API',
    timestamp: new Date().toISOString(),
    databaseConnected: isDBReady(),
    groqConfigured: isGroqConfigured(),
    groqModel: env.GROQ_MODEL,
    embedding: getEmbeddingInfo(),
  });
});

router.use('/auth', authRoutes);
router.use('/chat', chatRoutes);
router.use('/documents', documentRoutes);
router.use('/faqs', faqRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/admin', adminRoutes);

export default router;
