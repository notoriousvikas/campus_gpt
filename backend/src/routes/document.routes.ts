import { Router } from 'express';
import {
  deleteDocument,
  getDocumentDetails,
  listDocuments,
  reindexDocument,
  uploadDocument,
} from '../controllers/document.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { documentUpload } from '../middleware/upload.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', listDocuments);
router.post('/upload', documentUpload.single('file'), uploadDocument);
router.get('/:id', getDocumentDetails);
router.post('/:id/reindex', reindexDocument);
router.delete('/:id', deleteDocument);

export default router;
