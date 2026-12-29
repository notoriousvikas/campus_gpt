# CampusGPT Evaluation Suite

This directory contains **66 test cases** (`test-cases.json`):
- **10 questions per category** across all 6 modules (60 questions total), including typo/informal queries (`"wht is admisson fee?"`, `"libary timng?"`, `"hw to get hal tckt?"`)
- **6 adversarial & edge cases**: missing information, out-of-scope trivia, prompt injection attempt, medical diagnosis refusal, and cross-category isolation check.

## Running the Evaluation

1. Configure `.env` with `MONGODB_URI` and `GROQ_API_KEY`.
2. Seed the sample knowledge base:
   ```bash
   npm run seed
   ```
3. Execute the live RAG evaluation:
   ```bash
   npm run evaluate
   ```

The script writes real, unfabricated execution metrics to:
- `evaluation/results.json`
- `docs/EVALUATION_RESULTS.md`
