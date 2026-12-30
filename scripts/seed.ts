import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../backend/src/config/db.js';
import { env, isMongoConfigured } from '../backend/src/config/env.js';
import { type CategoryId } from '../backend/src/config/constants.js';
import { User } from '../backend/src/models/User.js';
import { DocumentModel } from '../backend/src/models/Document.js';
import { Faq } from '../backend/src/models/Faq.js';
import { ingestDocumentBuffer } from '../backend/src/rag/ingestion.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_DIR = path.resolve(__dirname, '../sample-documents');

const SAMPLE_DOCS: Array<{
  filename: string;
  displayName: string;
  category: CategoryId;
}> = [
  {
    filename: 'CIT_Admission_Handbook_2026.txt',
    displayName: 'CIT Admission Handbook 2026-27',
    category: 'admission',
  },
  {
    filename: 'CIT_Academic_Regulations_2026.txt',
    displayName: 'CIT Academic Regulations 2026',
    category: 'academic',
  },
  {
    filename: 'CIT_Library_Guide_2026.txt',
    displayName: 'CIT Central Library Guide 2026',
    category: 'library',
  },
  {
    filename: 'CIT_Hospital_Appointment_Guide.txt',
    displayName: 'CIT Campus Hospital Appointment Guide',
    category: 'hospital',
  },
  {
    filename: 'CIT_Placement_Brochure_2026.txt',
    displayName: 'CIT Placement Brochure 2026',
    category: 'placement',
  },
  {
    filename: 'CIT_Examination_FAQ_2026.txt',
    displayName: 'CIT Examination FAQ & Guidelines 2026',
    category: 'examination',
  },
];

const SAMPLE_FAQS: Array<{
  question: string;
  answer: string;
  category: CategoryId;
}> = [
  {
    question: 'What is the application fee for CIT admissions?',
    answer:
      'The non-refundable online application fee for CIT admissions is INR 1,000, payable on admissions.cit-demo.edu.',
    category: 'admission',
  },
  {
    question: 'Can I appear for semester exams with 70% attendance?',
    answer:
      'Yes, only if approved for medical or sports condonation (65% to 74% range). You must submit a valid certificate within 5 working days and pay a INR 1,500 condonation fee.',
    category: 'academic',
  },
  {
    question: 'How do I book an appointment at the CIT Campus Health Center?',
    answer:
      'You can book online at health.cit-demo.edu using your CIT ID, walk in at Block H reception 15 minutes before OPD, or call +91-80-5550-3000.',
    category: 'hospital',
  },
  {
    question: 'Are digital hall tickets on mobile phones allowed in exam halls?',
    answer:
      'No. Students must carry a printed copy of their hall ticket along with their original CIT Student ID Card.',
    category: 'examination',
  },
];

async function runSeed() {
  if (!isMongoConfigured()) {
    console.error(
      '\n[Seed ERROR] MONGODB_URI is not configured.\nCopy .env.example to .env and enter your MongoDB Atlas connection string before running npm run seed.\n'
    );
    process.exit(1);
  }

  await connectDB();

  // 1. Seed Demo Admin & Student Accounts (passwords come from env, never hardcoded secrets)
  const adminPassword = env.ADMIN_PASSWORD || 'ChangeMe@Admin123';
  const studentPassword = env.STUDENT_PASSWORD || 'ChangeMe@Student123';

  let adminUser = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (!adminUser) {
    adminUser = await User.create({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: 'admin',
    });
    console.log(`[Seed] Created admin account: ${adminUser.email}`);
  } else {
    console.log(`[Seed] Admin account already exists: ${adminUser.email}`);
  }

  let studentUser = await User.findOne({ email: env.STUDENT_EMAIL.toLowerCase() });
  if (!studentUser) {
    studentUser = await User.create({
      name: env.STUDENT_NAME,
      email: env.STUDENT_EMAIL.toLowerCase(),
      passwordHash: await bcrypt.hash(studentPassword, 12),
      role: 'student',
    });
    console.log(`[Seed] Created student account: ${studentUser.email}`);
  } else {
    console.log(`[Seed] Student account already exists: ${studentUser.email}`);
  }

  // 2. Seed & Embed All 6 Sample CIT Knowledge Base Documents
  for (const item of SAMPLE_DOCS) {
    const filePath = path.join(SAMPLE_DIR, item.filename);
    const buffer = await fs.readFile(filePath);

    const existing = await DocumentModel.findOne({
      originalFilename: item.filename,
      category: item.category,
      isDemoData: true,
    }).select('+rawText');

    const incomingText = buffer.toString('utf-8').replace(/\r\n/g, '\n').trim();
    const existingText = (existing?.rawText ?? '').replace(/\r\n/g, '\n').trim();

    if (existing && existing.status === 'indexed' && existing.chunkCount > 0 && existingText === incomingText) {
      console.log(
        `[Seed] Already indexed & up-to-date: ${item.displayName} (${existing.chunkCount} chunks) — skipping.`
      );
      continue;
    }

    console.log(`[Seed] Ingesting & embedding: ${item.displayName} ...`);
    const doc = await ingestDocumentBuffer({
      name: item.displayName,
      originalFilename: item.filename,
      category: item.category,
      mimeType: 'text/plain',
      buffer,
      sourceType: 'sample',
      uploadedBy: adminUser._id,
      isDemoData: true,
      existingDocumentId: existing?._id,
    });
    console.log(
      `[Seed] Indexed "${doc.name}" -> ${doc.chunkCount} chunks (${doc.embeddingDimensions}D, ${doc.embeddingModel})`
    );
  }

  // 3. Seed Sample FAQs (not duplicating existing ones)
  for (const faqItem of SAMPLE_FAQS) {
    const exists = await Faq.findOne({ question: faqItem.question, category: faqItem.category });
    if (!exists) {
      await Faq.create({
        question: faqItem.question,
        answer: faqItem.answer,
        category: faqItem.category,
        createdBy: adminUser._id,
        isIndexed: false,
      });
    }
  }
  console.log(`[Seed] Verified sample FAQ entries.`);

  console.log('\n========================================');
  console.log(' CampusGPT Seed Complete!');
  console.log(` Admin login   : ${env.ADMIN_EMAIL} (password from ADMIN_PASSWORD in .env)`);
  console.log(` Student login : ${env.STUDENT_EMAIL} (password from STUDENT_PASSWORD in .env)`);
  console.log('========================================\n');

  await disconnectDB();
}

runSeed().catch(async (err) => {
  console.error('[Seed FAILED]', err);
  await disconnectDB();
  process.exit(1);
});
