# CampusGPT – Production Deployment Guide

This guide covers deploying **CampusGPT (CIT Admission Assistant)** to production safely.

---

## 1. Pre-Deployment Security Checklist

- [ ] `NODE_ENV=production` is set on both backend and frontend.
- [ ] `JWT_SECRET` is a strong random string of **32+ characters** (backend refuses to start in production if left as a placeholder).
- [ ] `ADMIN_PASSWORD` and `STUDENT_PASSWORD` are changed from default `ChangeMe@...` values.
- [ ] `ENABLE_DEMO_LOGIN=false` (default in production — hides one-click User/Admin quick login buttons and disables `POST /api/auth/demo-login`).
- [ ] `GROQ_API_KEY` and `MONGODB_URI` are stored only in backend environment secrets (never in frontend env vars).
- [ ] `FRONTEND_URL` on the backend matches your exact deployed frontend origin (e.g., `https://campusgpt.vercel.app`).
- [ ] MongoDB Atlas Vector Search index (`campusgpt_vector_index`) is created and **Active** (see [ATLAS_SETUP.md](ATLAS_SETUP.md)).

---

## 2. Option A — Recommended Free Cloud Stack (Vercel + Render + Atlas)

### Backend on Render
1. Push your repository to GitHub (confirm `.env` is ignored by `.gitignore`).
2. In Render, click **New → Blueprint** and select this repo (uses [render.yaml](../render.yaml)).
3. Fill in the secret env vars: `GROQ_API_KEY`, `MONGODB_URI`, and `FRONTEND_URL`.
4. Render automatically builds (`npm run build --workspace=backend`), starts (`node backend/dist/server.js`), generates a strong `JWT_SECRET`, and monitors `/api/health`.

### Frontend on Vercel
1. In Vercel, import the same GitHub repository.
2. Set **Root Directory** to `frontend` (uses [frontend/vercel.json](../frontend/vercel.json)).
3. Add Environment Variable:
   ```env
   NEXT_PUBLIC_API_URL=https://<your-render-backend>.onrender.com/api
   ```
4. Deploy. Update `FRONTEND_URL` in Render to your Vercel URL (e.g., `https://your-app.vercel.app`, no trailing slash).

---

## 3. Option B — Self-Hosted with Docker Compose

1. Create a production `.env` file based on `.env.example` with real secrets and `NEXT_PUBLIC_API_URL`.
2. Build and start both containers:
   ```bash
   docker compose up -d --build
   ```
3. Check status and health:
   ```bash
   docker compose ps
   curl http://localhost:5000/api/health
   ```
4. Persistent volume `transformers_cache` caches the local embedding model across restarts.

---

## 4. Production Smoke Tests

After deploying:
1. Open `https://<backend>/api/health` — verify `databaseConnected: true` and `groqConfigured: true`.
2. Open `https://<frontend>/login` — confirm quick login buttons are hidden when `ENABLE_DEMO_LOGIN=false`.
3. Sign in with your real admin account, verify `/admin` loads, and upload a test admission PDF.
4. Ask an admission question in `/chat` and confirm streaming reply + clickable source citation.
