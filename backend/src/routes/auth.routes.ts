import { Router } from 'express';
import {
  createGuestSession,
  demoLogin,
  demoLoginSchema,
  getAuthConfig,
  getMe,
  login,
  loginSchema,
  logout,
  register,
  registerSchema,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/config', getAuthConfig);
router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/demo-login', authLimiter, validateBody(demoLoginSchema), demoLogin);
router.post('/guest', authLimiter, createGuestSession);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);

export default router;
