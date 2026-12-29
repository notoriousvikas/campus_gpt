# Groq API & MongoDB Atlas Vector Search Setup Guide

This guide walks you through obtaining free-tier credentials for **CampusGPT** in about 5 minutes.

---

## 1. Get a Free Groq API Key

1. Visit **https://console.groq.com** and sign in (Google/GitHub supported).
2. Navigate to **API Keys** → **Create API Key**.
3. Name it `campusgpt-dev` and copy the generated key (`gsk_...`).
4. Paste it into your root `.env` file:
   ```env
   GROQ_API_KEY=gsk_your_copied_key_here
   GROQ_MODEL=llama-3.3-70b-versatile
   ```
5. Optional faster/lighter alternative model: `llama-3.1-8b-instant`.

> Never commit your `.env` file or share your API key publicly.

---

## 2. Configure MongoDB Atlas (Free M0 Tier)

1. Go to **https://www.mongodb.com/cloud/atlas** and sign up for a free account.
2. Create a new **M0 Free Shared Cluster**.
3. Under **Database Access**, create a database user (e.g., `campusgpt_user`) with a strong password and `Read and write to any database`.
4. Under **Network Access**, allow your current IP address (or `0.0.0.0/0` temporarily for college demo networks).
5. Click **Connect** → **Drivers** → copy the Node.js connection string:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/campusgpt?retryWrites=true&w=majority
   ```
   Replace `<username>`, `<password>`, and `<cluster>` with your real values.

---

## 3. Create the MongoDB Atlas Vector Search Index

1. Seed the database first (`npm run seed`) so the `documentchunks` collection is created.
2. In MongoDB Atlas, open your cluster → **Atlas Search** / **Vector Search** tab → **Create Search Index**.
3. Choose **JSON Editor** → **Atlas Vector Search**.
4. Select database `campusgpt` and collection `documentchunks`.
5. Set **Index Name** to `campusgpt_vector_index` (must match `VECTOR_SEARCH_INDEX` in `.env`).
6. Paste this exact JSON definition (384 dimensions for `Xenova/all-MiniLM-L6-v2`):

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "category"
    }
  ]
}
```

7. Click **Next** → **Create Search Index** and wait ~1 minute until its status shows **Active**.

### What if Atlas Vector Search is NOT configured yet?
CampusGPT automatically detects this and falls back to its documented **local cosine similarity fallback** (calculating exact cosine similarity over the category-filtered vectors inside Node.js). You can verify which engine ran inside **Admin Dashboard → RAG Inspector** (`Atlas Vector` vs `Local Cosine`).
