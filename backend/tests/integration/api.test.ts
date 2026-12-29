import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { signToken } from '../../src/middleware/auth.js';

const app = createApp();

const studentToken = signToken({
  userId: '507f1f77bcf86cd799439011',
  email: 'student@cit-test.edu',
  name: 'Test Student',
  role: 'student',
});

const adminToken = signToken({
  userId: '507f1f77bcf86cd799439012',
  email: 'admin@cit-test.edu',
  name: 'Test Admin',
  role: 'admin',
});

describe('CampusGPT API Integration Tests', () => {
  it('GET /api/health returns service status without leaking secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('CampusGPT Backend API');
    expect(res.body).not.toHaveProperty('GROQ_API_KEY');
    expect(res.body).not.toHaveProperty('JWT_SECRET');
  });

  it('GET /api/chat/categories returns the Admission Enquiry module', async () => {
    const res = await request(app).get('/api/chat/categories');
    expect(res.status).toBe(200);
    expect(res.body.categories).toHaveLength(1);
    expect(res.body.categories[0].id).toBe('admission');
  });

  it('blocks unauthenticated access to protected conversation & admin routes', async () => {
    expect((await request(app).get('/api/chat/conversations')).status).toBe(401);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/admin/overview')).status).toBe(401);
    expect((await request(app).get('/api/documents')).status).toBe(401);
    expect((await request(app).get('/api/faqs')).status).toBe(401);
  });

  it('enforces RBAC: student tokens cannot access admin, document, or FAQ endpoints', async () => {
    expect(
      (
        await request(app)
          .get('/api/admin/overview')
          .set('Authorization', `Bearer ${studentToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/documents')
          .set('Authorization', `Bearer ${studentToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/admin/retrieval-logs')
          .set('Authorization', `Bearer ${studentToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/feedback')
          .set('Authorization', `Bearer ${studentToken}`)
      ).status
    ).toBe(403);
  });

  it('returns authenticated user profile via /api/auth/me', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('student@cit-test.edu');
    expect(res.body.user.role).toBe('student');
  });

  it('rejects empty or invalid auth registration payloads', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request payload');
  });

  it('rejects empty chat queries with 400 validation error', async () => {
    const res = await request(app)
      .post('/api/chat/stream')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ message: '   ', category: 'auto' });
    expect(res.status).toBe(400);
  });

  it('rejects unsupported file types during document upload', async () => {
    const res = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('category', 'admission')
      .attach('file', Buffer.from('binary-content'), {
        filename: 'malware.exe',
        contentType: 'application/octet-stream',
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Unsupported file type');
  });

  it('GET /api/auth/config exposes demoLoginEnabled flag safely', async () => {
    const res = await request(app).get('/api/auth/config');
    expect(res.status).toBe(200);
    expect(typeof res.body.demoLoginEnabled).toBe('boolean');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toContain('Route not found');
  });
});
