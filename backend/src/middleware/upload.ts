import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import { ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES } from '../config/constants.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const uploadDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.memoryStorage();

export const documentUpload = multer({
  storage,
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeAllowed = Boolean(ALLOWED_MIME_TYPES[file.mimetype]);
    const extAllowed = ALLOWED_EXTENSIONS.includes(ext);

    if (!extAllowed || (!mimeAllowed && file.mimetype !== 'application/octet-stream')) {
      cb(
        new AppError(
          `Unsupported file type (${file.originalname}). Allowed types: PDF (.pdf), Word (.docx), Text (.txt, .md).`,
          400
        )
      );
      return;
    }

    cb(null, true);
  },
});
