# CampusGPT – AI-Powered College Assistant Using Groq API and Retrieval-Augmented Generation (RAG)

---

## 1. Title Page

- **Project Title:** CampusGPT – AI-Powered College Assistant
- **Institution (Demonstration Dataset):** Campus Institute of Technology (CIT) *(fictional demonstration data)*
- **Technology Stack:** Next.js, TypeScript, Tailwind CSS, Express.js, Node.js, Groq Cloud API (`llama-3.3-70b-versatile`), LangChain.js, Transformers.js (`Xenova/all-MiniLM-L6-v2`), MongoDB Atlas Vector Search
- **Course / Evaluation:** BTech Artificial Intelligence Assignment (25 Marks)
- **Submitted By:** `[Your Name / Roll Number]`
- **Guided By:** `[Faculty Name]`
- **Academic Year:** 2026–2027

---

## 2. Abstract

CampusGPT is a full-stack, Retrieval-Augmented Generation (RAG) chatbot designed to centralize college information access for students, parents, faculty members, and visitors. Instead of manually browsing scattered PDF circulars, handbooks, and notice boards, users can ask natural-language questions across six specialized campus modules: **Admissions, Student Academic Information, Library Assistance, Hospital Appointment Enquiry, Campus Placements, and Examination FAQ**. Every uploaded document is parsed, cleaned, split into overlapping chunks using LangChain.js, converted into 384-dimensional dense vector embeddings locally using Transformers.js, and stored in MongoDB Atlas. When a question arrives, CampusGPT generates a query embedding, runs category-isolated semantic vector search (with a documented local cosine similarity fallback), injects only verified excerpts into a guarded Groq Llama prompt, streams the answer via Server-Sent Events (SSE), and displays clickable source citations. An admin dashboard with document management, FAQ indexing, feedback tracking, unanswered query logs, and an interactive **RAG Inspector** provides full observability for demonstrations and academic evaluation.

---

## 3. Introduction

Modern higher education institutions publish hundreds of rules, schedules, fee charts, placement policies, and examination guidelines across separate PDFs, DOCX files, and web portals. First-year students, parents, and visitors frequently spend excessive time searching for simple answers such as minimum attendance rules, library fines, or OPD appointment procedures. Traditional rule-based chatbots fail when students rephrase questions or make spelling mistakes, while standalone Large Language Models (LLMs) often hallucinate institution-specific facts. CampusGPT combines fast LPU-accelerated LLM inference via **Groq Cloud API** with grounded **Retrieval-Augmented Generation (RAG)** to deliver accurate, verifiable, citation-backed responses inside a responsive ChatGPT-style interface.

---

## 4. Problem Statement

Students and stakeholders at colleges struggle to locate timely, accurate administrative information spread across static documents. Existing college websites offer poor search experiences, administrative offices face repetitive queries during peak admission and exam seasons, and generic AI chatbots risk generating fabricated fees, dates, or regulations because they have no access to official institutional documents.

---

## 5. Objectives

1. Build a unified, responsive, ChatGPT-inspired web workspace covering six specialized college domains.
2. Implement a genuine end-to-end RAG pipeline using real local embeddings (Transformers.js) and MongoDB vector storage.
3. Prevent cross-category information leakage using strict metadata filtering.
4. Integrate Groq Cloud API (`groq-sdk`) for ultra-low-latency streaming responses with prompt-injection defenses.
5. Display clickable document source citations for every grounded answer and refuse fabrication when data is missing.
6. Provide role-based authentication (student, guest visitor, admin) and persistent multi-session conversation history.
7. Build an admin console featuring document management, FAQ indexing, unanswered question tracking, and a live **RAG Inspector**.
8. Evaluate the system quantitatively using automated unit, integration, and 66-case domain test suites.

---

## 6. Target Users

- **Prospective Students & Parents:** Exploring eligibility, fee structures, scholarships, deadlines, and required documents.
- **Current Students:** Checking attendance rules, syllabus, library availability, placements, and exam guidelines.
- **Faculty & Visitors:** Quickly referencing academic regulations, hospital appointment procedures, and campus contacts.
- **College Administrators:** Uploading circulars, managing FAQs, monitoring feedback, identifying unanswered questions, and auditing RAG retrieval quality.

---

## 7. Existing System

| Limitation | Impact |
|---|---|
| Static PDFs and notice boards | Hard to search, poor mobile usability |
| Repetitive manual helpdesk queries | High administrative workload during exams/admissions |
| Keyword-only FAQ bots | Fail on typos (`"libary timng?"`) and paraphrasing |
| Standalone LLMs (no RAG) | Hallucinate inaccurate fees, dates, and rules |
| No source verification | Users cannot confirm whether an answer is official |

---

## 8. Proposed System

CampusGPT resolves these challenges by:
- Grounding every answer in uploaded institutional documents before calling the LLM.
- Using semantic vector embeddings rather than brittle keyword matching.
- Enforcing strict category metadata filters across all six campus modules.
- Returning exact citations (document name, page number, extracted snippet).
- Falling back honestly when sufficient context is unavailable instead of guessing.
- Recording every retrieval step in MongoDB so administrators can inspect performance and improve missing documents.

---

## 9. Technology Stack

- **Frontend:** Next.js (App Router), React 19, TypeScript, Tailwind CSS, Shadcn-style UI components, Framer Motion, Lucide React, React Markdown (`remark-gfm`), Recharts.
- **Backend:** Node.js, Express.js, TypeScript, REST APIs, Server-Sent Events (SSE), Helmet, CORS, express-rate-limit, Zod validation.
- **AI & RAG:** Official Groq JavaScript SDK (`groq-sdk`), `llama-3.3-70b-versatile`, LangChain.js (`@langchain/textsplitters`), Transformers.js (`@huggingface/transformers` with `Xenova/all-MiniLM-L6-v2`).
- **Database:** MongoDB Atlas, Mongoose ODM, MongoDB Atlas Vector Search (with documented local cosine similarity fallback).
- **Document Processing:** `pdf-parse`, `mammoth` (DOCX), UTF-8 TXT/Markdown parser, `multer`.
- **Security & Auth:** JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (`student`, `admin`, `guest`).
- **Testing:** Vitest, Supertest, automated 66-case evaluation script.

*Strict Constraint Compliance:* Zero Python, zero Flask/FastAPI/Django, zero OpenAI API, zero Grok/xAI API.

---

## 10. Artificial Intelligence Concepts

1. **Natural Language Processing (NLP):** Cleaning, normalizing informal student queries/typos, and extracting intent/category.
2. **Large Language Models (LLMs):** Transformer-based generative models capable of reading context excerpts and synthesizing clear explanations.
3. **Dense Vector Embeddings:** Mapping text passages into fixed-length numerical arrays (384D) that capture semantic meaning.
4. **Semantic Similarity Search:** Finding text chunks whose meaning is closest to the user's question even when exact words differ.
5. **Retrieval-Augmented Generation (RAG):** Combining external knowledge retrieval with generative synthesis to stay factual and grounded.
6. **Guardrails & Prompt Engineering:** Using low temperature (`0.2`), explicit grounding rules, and XML-like `<untrusted_document>` delimiters to defend against prompt injection.

---

## 11. Groq API Integration

Groq runs open-weights models such as Meta's **Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`)** on custom Language Processing Units (LPUs), delivering very fast token streaming ideal for real-time chat. CampusGPT isolates Groq access inside a reusable backend service (`backend/src/services/groq.service.ts`) that provides:
- Environment-based API key & model configuration (never exposed to the frontend).
- Streaming token delivery over Server-Sent Events (SSE).
- Configurable low temperature (`0.2`) for factual accuracy.
- Request timeouts, abort cancellation (Stop button), rate-limit error messages, and bounded retries for transient errors.

---

## 12. Retrieval-Augmented Generation (RAG)

Instead of retraining or fine-tuning an LLM whenever a college updates its fee chart or timetable, RAG updates knowledge simply by indexing new documents into MongoDB. At query time, the top-K relevant document chunks are retrieved and supplied to Groq as reference context. This drastically reduces hallucinations and ensures answers stay up to date.

---

## 13. Embeddings

CampusGPT uses **`Xenova/all-MiniLM-L6-v2`** executed locally inside Node.js through `@huggingface/transformers`. It produces **384-dimensional L2-normalized float vectors** using mean pooling. The model is downloaded once, cached on disk (`EMBEDDING_CACHE_DIR`), and reused via a singleton promise across all requests so inference stays fast and zero per-token embedding cost is incurred.

---

## 14. Vector Databases

Each document chunk is stored in the `DocumentChunk` MongoDB collection along with its `embedding` array, `documentId`, `documentName`, `category`, `pageNumber`, `chunkIndex`, `embeddingModel`, `embeddingDimensions`, and `uploadDate`. On MongoDB Atlas, an Atlas Vector Search index (`campusgpt_vector_index`) accelerates approximate nearest-neighbor search with pre-filtering on `category`. If the index is unavailable (e.g., local MongoDB), CampusGPT automatically uses a documented local cosine similarity fallback.

---

## 15. Semantic Similarity Search

Given a normalized query vector $\mathbf{q}$ and a document chunk vector $\mathbf{d}$, cosine similarity is calculated as:

$$\text{cosine}(\mathbf{q}, \mathbf{d}) = \frac{\mathbf{q} \cdot \mathbf{d}}{\|\mathbf{q}\| \, \|\mathbf{d}\|}$$

Because embeddings are L2-normalized, values close to `1.0` indicate strong semantic agreement. CampusGPT further applies a lightweight hybrid score combining **88% semantic cosine similarity** and **12% keyword overlap** to remain robust against exact acronyms (`OPD`, `CTC`, `CGPA`, `75%`). Chunks below `SIMILARITY_THRESHOLD` are discarded so irrelevant excerpts never pollute the prompt.

---

## 16. System Architecture

```mermaid
flowchart TB
    User["Student / Parent / Admin Browser"] --> FE["Next.js App Router Frontend<br/>(TypeScript, Tailwind, Framer Motion)"]
    FE -- "REST API + SSE Streaming" --> BE["Express.js + TypeScript Backend<br/>(JWT Auth, RBAC, Rate Limiting)"]
    BE --> Ingestion["Document Ingestion<br/>(pdf-parse, Mammoth, LangChain.js)"]
    BE --> Emb["Local Embedding Engine<br/>(Transformers.js: all-MiniLM-L6-v2)"]
    BE --> Ret["Semantic Retrieval<br/>(Atlas Vector Search / Cosine Fallback)"]
    Ingestion --> Emb
    Emb --> DB[("MongoDB Atlas<br/>Users, Chats, Docs, Chunks, Logs")]
    Ret --> DB
    BE --> Groq["Groq Cloud API<br/>(llama-3.3-70b-versatile)"]
    Groq -- "Streamed Tokens" --> BE
    BE -- "SSE + Citations + Metrics" --> FE
```

---

## 17. RAG Pipeline Architecture

### A. Document Ingestion Pipeline

```mermaid
flowchart LR
    Upload["Admin Uploads<br/>PDF / DOCX / TXT"] --> Validate["Multer Type & Size<br/>Validation"]
    Validate --> Extract["Text Extraction<br/>(pdf-parse / Mammoth)"]
    Extract --> Clean["Clean & Preserve<br/>Page Markers"]
    Clean --> Split["LangChain.js Splitter<br/>(800 chars, 150 overlap)"]
    Split --> Embed["Transformers.js<br/>384D Embeddings"]
    Embed --> Store[("MongoDB<br/>DocumentChunk + Metadata")]
```

### B. Question-Answering Pipeline

```mermaid
flowchart TD
    Q["User Question"] --> Val["Query Validation & Prompt Injection Check"]
    Val --> Cat["Category Selection<br/>(Manual / Auto Detect / Memory)"]
    Cat --> Norm["Typo Normalization & Follow-up Hint"]
    Norm --> QEmb["Generate 384D Query Embedding"]
    QEmb --> VS["Vector Search<br/>(Strict Category Filter)"]
    VS --> Filter["Top-K (5) & Similarity Threshold Filter"]
    Filter -- "Context Found" --> Ctx["Construct Grounded Prompt<br/>(&lt;untrusted_document&gt; tags)"]
    Filter -- "Insufficient Context" --> Fallback["Honest Fallback Message<br/>+ Log Unanswered Question"]
    Ctx --> Groq["Groq LLM Streaming API"]
    Groq --> Out["Answer + Source Citations + Follow-Ups"]
    Out --> Save["Persist Message & RetrievalLog"]
```

---

## 18. Conversation Flow

```mermaid
sequenceDiagram
    actor U as User
    participant F as Next.js Chat UI
    participant B as Express Backend
    participant M as MongoDB Atlas
    participant G as Groq Cloud API

    U->>F: Type question & press Enter
    F->>B: POST /api/chat/stream (SSE)
    B->>M: Verify user & load recent chat history
    B->>B: Detect category & compute query embedding
    B->>M: Retrieve Top-K category-filtered chunks
    B-->>F: SSE event: meta + status
    B->>G: Stream grounded prompt + history
    G-->>B: Token stream
    B-->>F: SSE event: token (real-time typing)
    B->>M: Save assistant message, sources & RetrievalLog
    B-->>F: SSE event: done (citations, follow-ups, latency)
    F-->>U: Render Markdown answer + clickable Source Cards
```

---

## 19. Database Design

```mermaid
erDiagram
    USER ||--o{ CONVERSATION : owns
    USER ||--o{ MESSAGE : authors
    CONVERSATION ||--o{ MESSAGE : contains
    MESSAGE ||--o| FEEDBACK : receives
    MESSAGE ||--o| RETRIEVALLOG : traced_by
    DOCUMENT ||--o{ DOCUMENTCHUNK : split_into
    FAQ ||--o| DOCUMENT : indexed_as

    USER {
        ObjectId _id
        string name
        string email
        string passwordHash
        string role
    }
    CONVERSATION {
        ObjectId _id
        ObjectId userId
        string title
        string category
        number messageCount
    }
    MESSAGE {
        ObjectId _id
        ObjectId conversationId
        string role
        string content
        array sources
        string feedback
        number responseTimeMs
    }
    DOCUMENT {
        ObjectId _id
        string name
        string category
        string status
        number chunkCount
        string embeddingModel
    }
    DOCUMENTCHUNK {
        ObjectId _id
        ObjectId documentId
        string category
        string text
        array embedding
        number pageNumber
        number chunkIndex
    }
    RETRIEVALLOG {
        ObjectId _id
        string originalQuery
        string category
        number retrievalLatencyMs
        number generationLatencyMs
        boolean sufficientContext
    }
```

---

## 20. Implementation Methodology

The monorepo was constructed systematically in modular TypeScript packages:
1. **Monorepo Scaffolding:** Root workspace scripts (`dev`, `build`, `seed`, `test`, `evaluate`).
2. **Backend Core & Security:** Zod-validated environment loader, Helmet, CORS, rate limiters, JWT auth middleware, strict RBAC (`student`, `guest`, `admin`), and Multer upload filters.
3. **Database Layer:** Eight indexed Mongoose schemas ensuring strict per-user conversation ownership and cascading chunk deletion.
4. **RAG Engine:** LangChain.js `RecursiveCharacterTextSplitter`, cached Transformers.js embedding generator, dual Atlas/cosine vector search with strict category isolation, typo normalizer, and prompt-injection sanitizer.
5. **Groq Streaming Service:** Reusable `groq-sdk` wrapper with abort signal propagation, timeout control, and retry logic.
6. **Frontend Chat Workspace:** Direct-entry ChatGPT-style interface with collapsible sidebar, date-grouped history, search, rename/delete, dark/light themes, SSE streaming, Markdown/tables, clickable source cards, follow-ups, and thumbs feedback.
7. **Admin Console & RAG Inspector:** Real-time Recharts analytics, document upload/preview/re-index/delete, FAQ indexing, unanswered queries, and visual RAG pipeline trace.
8. **Sample Knowledge Base & Scripts:** Six comprehensive fictional CIT handbooks plus automated seed and evaluation scripts.

---

## 21. Testing Methodology

CampusGPT employs a three-tier JavaScript/TypeScript verification suite:
1. **Unit Tests (Vitest):** Validates cosine similarity, vector normalization, text cleaning, typo correction, prompt-injection detection, indirect injection tag stripping, smart category detection + follow-up memory, LangChain.js multi-page chunking, and source deduplication.
2. **API Integration Tests (Supertest):** Validates `/api/health` secret safety, `/api/chat/categories`, JWT enforcement (401), RBAC isolation (403 for student tokens on admin/document/FAQ endpoints), payload validation (400), empty query rejection, and unsupported `.exe` upload rejection.
3. **Live RAG Evaluation Suite (`npm run evaluate`):** Executes **66 test cases** (`evaluation/test-cases.json`) — 10 per category across all 6 modules plus 6 edge/adversarial cases — against the live MongoDB + Transformers.js + Groq stack.

---

## 22. Actual Testing Results

- **Unit & Integration Test Suite:** Verified locally via `npm test` (exact pass/fail counts are reported by Vitest during execution — never fabricated).
- **Live 66-Case RAG Evaluation:** Run `npm run seed` followed by `npm run evaluate` once your `MONGODB_URI` and `GROQ_API_KEY` are configured in `.env`. Actual measured results are written automatically to `evaluation/results.json` and `docs/EVALUATION_RESULTS.md`.

---

## 23. Accuracy Analysis

CampusGPT tracks three complementary accuracy dimensions during live evaluation:
- **Retrieval Relevance (%):** Percentage of in-scope questions where at least one relevant chunk exceeds `SIMILARITY_THRESHOLD`.
- **Citation Correctness (%):** Percentage of questions where the expected handbook appears in the retrieved `sources` list.
- **Answer Accuracy (%):** Percentage of expected factual values (fees, timings, percentages, deadlines, phone numbers) faithfully present in the generated response.
- **Unanswered Question Rate (%):** Ratio of queries falling back honestly instead of hallucinating.

---

## 24. Performance Analysis

Latency is measured end-to-end using `performance.now()` and split inside `RetrievalLog` into:
- **Retrieval Latency:** Query embedding generation (local CPU ONNX) + MongoDB vector search.
- **Generation Latency:** Groq LPU streaming completion time (`llama-3.3-70b-versatile`).
- **Total Latency:** Combined user-perceived response time shown directly on every message bubble and in the Admin Dashboard.

---

## 25. Ethical Concerns

- **Hallucination Risk:** Incorrect fee or exam dates can harm students. Mitigated by strict RAG grounding, low temperature (`0.2`), and explicit fallback messages.
- **Medical Safety:** Campus Hospital answers are strictly restricted to administrative appointment procedures, never medical diagnosis or prescriptions.
- **Transparency:** Every answer clearly discloses it is AI-generated and reminds users that official college notices take priority.

---

## 26. Privacy and Responsible AI

- Zero API keys or secrets exposed in client bundles or `/api/health`.
- Passwords hashed with `bcryptjs` (salt rounds: 12).
- Private conversation history strictly scoped to the authenticated `userId`.
- Users can delete their own conversations at any time.
- Uploaded documents treated as untrusted data inside `<untrusted_document>` delimiters.
- Rate limiting protects authentication and chat endpoints from abuse.

---

## 27. Limitations

- **Scanned Image PDFs:** `pdf-parse` extracts embedded text layers; image-only scanned PDFs would require OCR preprocessing.
- **Local CPU Model Loading:** Transformers.js takes a few seconds on initial startup to download and cache the ONNX model.
- **Demonstration Data:** All CIT handbooks, fees, statistics, and contacts are fictional demo data for academic evaluation.
- **Atlas Vector Search Quota:** Free-tier clusters require creating the vector index once (otherwise the slower O(N) local cosine fallback is used).

---

## 28. Future Enhancements

- Add OCR support (e.g., Tesseract.js) for scanned PDF circulars.
- Add multilingual support (Hindi/regional languages) for parents.
- Integrate cross-encoder reranking for even higher precision on large document collections.
- Support voice input/output and WhatsApp/Telegram campus bot connectors.
- Add automated scheduled scraping of official college notice pages with admin approval.

---

## 29. Conclusion

CampusGPT demonstrates how modern JavaScript/TypeScript full-stack engineering combines with Groq LPU inference, local Transformers.js embeddings, LangChain.js text splitting, and MongoDB Atlas Vector Search to solve a real campus information problem. By grounding every response in verifiable institutional documents, supporting six specialized modules, offering a polished ChatGPT-style interface, and providing transparent RAG inspection tools for viva evaluation, CampusGPT fulfills all technical and academic objectives cleanly and responsibly.

---

## 30. References

1. Lewis, P. et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. NeurIPS.
2. Reimers, N. & Gurevych, I. (2019). *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks*. EMNLP.
3. Groq Cloud Documentation — Production Models & JavaScript SDK: https://console.groq.com/docs
4. MongoDB Atlas Vector Search Documentation: https://www.mongodb.com/docs/atlas/atlas-vector-search/
5. Hugging Face Transformers.js Documentation: https://huggingface.co/docs/transformers.js
6. LangChain.js Text Splitters Documentation: https://js.langchain.com/docs/concepts/text_splitters/
7. Next.js App Router Documentation: https://nextjs.org/docs
