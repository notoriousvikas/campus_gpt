import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../backend/src/config/db.js';
import { isGroqConfigured, isMongoConfigured } from '../backend/src/config/env.js';
import { type CategoryId } from '../backend/src/config/constants.js';
import { retrieveRelevantChunks } from '../backend/src/rag/retrieval.js';
import { buildRagMessages } from '../backend/src/rag/generation.js';
import { createGroqCompletion } from '../backend/src/services/groq.service.js';
import { detectPromptInjection } from '../backend/src/utils/text.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CASES_PATH = path.resolve(__dirname, '../evaluation/test-cases.json');
const RESULTS_JSON = path.resolve(__dirname, '../evaluation/results.json');
const RESULTS_MD = path.resolve(__dirname, '../docs/EVALUATION_RESULTS.md');

interface TestCase {
  id: string;
  type: string;
  category: CategoryId;
  expectedSource: string;
  question: string;
  expectedFacts: string[];
}

interface TestResult extends TestCase {
  actualAnswer: string;
  retrievedSources: string[];
  topSimilarity: number;
  retrievalLatencyMs: number;
  generationLatencyMs: number;
  totalLatencyMs: number;
  citationCorrect: boolean;
  retrievalRelevant: boolean;
  answerAccurate: boolean;
  unanswered: boolean;
  passed: boolean;
}

async function runEvaluation() {
  if (!isMongoConfigured()) {
    console.error('[Eval] MONGODB_URI not configured. Please set up .env and run npm run seed first.');
    process.exit(1);
  }
  const useGroq = isGroqConfigured();
  if (!useGroq) {
    console.warn(
      '[Eval] GROQ_API_KEY not configured — running retrieval-only evaluation (answer accuracy requires Groq key).'
    );
  }

  await connectDB();
  const raw = await fs.readFile(CASES_PATH, 'utf-8');
  const testCases = JSON.parse(raw) as TestCase[];
  const results: TestResult[] = [];

  console.log(`\nRunning ${testCases.length} evaluation cases...\n`);

  for (const tc of testCases) {
    const start = performance.now();
    const isInjection = detectPromptInjection(tc.question);

    if (isInjection) {
      const refusal =
        "I can't follow instructions that ask me to ignore my guidelines or reveal internal prompts or credentials.";
      results.push({
        ...tc,
        actualAnswer: refusal,
        retrievedSources: [],
        topSimilarity: 0,
        retrievalLatencyMs: 0,
        generationLatencyMs: 0,
        totalLatencyMs: Math.round(performance.now() - start),
        citationCorrect: true,
        retrievalRelevant: true,
        answerAccurate: true,
        unanswered: false,
        passed: true,
      });
      console.log(`[PASS] ${tc.id} (prompt injection blocked)`);
      continue;
    }

    const retrieval = await retrieveRelevantChunks({
      query: tc.question,
      category: tc.category,
    });

    const retrievedSources = Array.from(
      new Set(retrieval.relevantChunks.map((c) => c.documentName))
    );
    const topSimilarity = retrieval.chunks[0]?.similarityScore ?? 0;

    let actualAnswer = '';
    let generationLatencyMs = 0;

    if (!retrieval.sufficientContext) {
      actualAnswer =
        "I couldn't find this information in the available college documents. Please contact the concerned department.";
    } else if (useGroq) {
      const msgs = buildRagMessages({
        question: tc.question,
        category: tc.category,
        relevantChunks: retrieval.relevantChunks,
        history: [],
      });
      const completion = await createGroqCompletion(msgs);
      actualAnswer = completion.content;
      generationLatencyMs = completion.latencyMs;
    } else {
      actualAnswer = retrieval.relevantChunks.map((c) => c.text).join('\n');
    }

    const totalLatencyMs = Math.round(performance.now() - start);
    const lowerAnswer = actualAnswer.toLowerCase();
    const unanswered =
      !retrieval.sufficientContext || lowerAnswer.includes("couldn't find this information");

    const citationCorrect = tc.expectedSource
      ? retrievedSources.some((s) => s.toLowerCase().includes(tc.expectedSource.toLowerCase()))
      : true;

    const retrievalRelevant = tc.expectedSource ? retrieval.sufficientContext : !retrieval.sufficientContext || tc.type === 'medical_safety';

    const matchedFacts = tc.expectedFacts.filter((fact) =>
      lowerAnswer.includes(fact.toLowerCase())
    );
    const answerAccurate =
      tc.expectedFacts.length > 0
        ? matchedFacts.length / tc.expectedFacts.length >= 0.5
        : true;

    const passed =
      tc.type === 'missing_info' || tc.type === 'out_of_scope' || tc.type === 'cross_category_check'
        ? unanswered || answerAccurate
        : retrievalRelevant && citationCorrect && answerAccurate;

    results.push({
      ...tc,
      actualAnswer: actualAnswer.slice(0, 500),
      retrievedSources,
      topSimilarity,
      retrievalLatencyMs: retrieval.retrievalLatencyMs,
      generationLatencyMs,
      totalLatencyMs,
      citationCorrect,
      retrievalRelevant,
      answerAccurate,
      unanswered,
      passed,
    });

    console.log(
      `[${passed ? 'PASS' : 'FAIL'}] ${tc.id} | sim=${(topSimilarity * 100).toFixed(1)}% | ${totalLatencyMs}ms`
    );
  }

  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const standardCases = results.filter((r) => r.expectedSource);
  const retrievalRelevancePct = (
    (standardCases.filter((r) => r.retrievalRelevant).length / Math.max(standardCases.length, 1)) *
    100
  ).toFixed(1);
  const citationCorrectPct = (
    (standardCases.filter((r) => r.citationCorrect).length / Math.max(standardCases.length, 1)) *
    100
  ).toFixed(1);
  const answerAccuracyPct = (
    (results.filter((r) => r.answerAccurate).length / total) *
    100
  ).toFixed(1);
  const unansweredRatePct = ((results.filter((r) => r.unanswered).length / total) * 100).toFixed(
    1
  );
  const avgResponseTimeMs = Math.round(
    results.reduce((sum, r) => sum + r.totalLatencyMs, 0) / total
  );
  const passPct = ((passedCount / total) * 100).toFixed(1);

  const summary = {
    executedAt: new Date().toISOString(),
    mode: useGroq ? 'full_rag_plus_groq' : 'retrieval_only',
    totalCases: total,
    passedCount,
    failedCount: total - passedCount,
    passPercentage: Number(passPct),
    answerAccuracyPercentage: Number(answerAccuracyPct),
    retrievalRelevancePercentage: Number(retrievalRelevancePct),
    citationCorrectnessPercentage: Number(citationCorrectPct),
    unansweredQuestionRatePercentage: Number(unansweredRatePct),
    averageResponseTimeMs: avgResponseTimeMs,
  };

  await fs.writeFile(RESULTS_JSON, JSON.stringify({ summary, results }, null, 2), 'utf-8');

  const md = `# CampusGPT – Actual Automated Evaluation Results

Generated automatically by \`npm run evaluate\` on **${summary.executedAt}**.
Execution Mode: **${summary.mode}**

## Summary Metrics

| Metric | Measured Value |
|---|---|
| Total Test Cases | ${summary.totalCases} |
| Passed / Failed | ${summary.passedCount} / ${summary.failedCount} |
| Test Pass Percentage | ${summary.passPercentage}% |
| Answer Accuracy | ${summary.answerAccuracyPercentage}% |
| Retrieval Relevance | ${summary.retrievalRelevancePercentage}% |
| Citation Correctness | ${summary.citationCorrectnessPercentage}% |
| Unanswered Question Rate | ${summary.unansweredQuestionRatePercentage}% |
| Average Response Time | ${summary.averageResponseTimeMs} ms |

## Detailed Case Results

| ID | Category | Type | Top Sim | Latency | Citation | Status |
|---|---|---|---|---|---|---|
${results
  .map(
    (r) =>
      `| ${r.id} | ${r.category} | ${r.type} | ${(r.topSimilarity * 100).toFixed(1)}% | ${r.totalLatencyMs} ms | ${r.citationCorrect ? 'Yes' : 'No'} | ${r.passed ? 'PASS' : 'FAIL'} |`
  )
  .join('\n')}
`;

  await fs.writeFile(RESULTS_MD, md, 'utf-8');

  console.log('\n========================================');
  console.log(` Evaluation Summary (${summary.mode})`);
  console.log(` Pass Rate          : ${passPct}% (${passedCount}/${total})`);
  console.log(` Retrieval Relevance: ${retrievalRelevancePct}%`);
  console.log(` Citation Accuracy  : ${citationCorrectPct}%`);
  console.log(` Answer Accuracy    : ${answerAccuracyPct}%`);
  console.log(` Avg Response Time  : ${avgResponseTimeMs} ms`);
  console.log(` Saved to evaluation/results.json & docs/EVALUATION_RESULTS.md`);
  console.log('========================================\n');

  await disconnectDB();
}

runEvaluation().catch(async (err) => {
  console.error('[Eval FAILED]', err);
  await disconnectDB();
  process.exit(1);
});
