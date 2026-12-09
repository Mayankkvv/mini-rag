# Evaluation results

- Run date: 2026-12-09T19:41:31.507Z
- Index: 4 chunks in `mini_rag_chunks`
- Chunking: 1000 tokens with 120 tokens of overlap
- Retrieval: top 20 by vector similarity, MMR (lambda 0.7) keeps 6, reranker keeps 3
- Models: gemini-embedding-2 (embeddings), rerank-v3.5 (rerank), openai/gpt-oss-120b (answers)

## Summary

| Metric | Result |
| --- | --- |
| Answer success (correct and cited) | 5/5 (100%) |
| Recall@3 (evidence chunk was returned) | 5/5 (100%) |
| Precision@1 (top chunk has the evidence) | 100% |
| Precision@3 (share of returned chunks with the evidence) | 33% |
| Citation precision (share of cited sources with the evidence) | 100% |
| Correct refusals (unanswerable questions) | 2/2 (100%) |
| Mean latency | 5545 ms |
| Mean tokens per question | 2001 |
| Mean estimated cost per question | $0.00268 |

## Cases

| Case | Question | Expected | Outcome | Top rerank score | Result | Latency |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | How many days of paid annual leave does an employee get each year, and how many unused days can be carried forward? | answer | answered | 0.87 | PASS | 2482 ms |
| G2 | What is the maximum hotel reimbursement per night in metro cities? | answer | answered | 0.79 | PASS | 1695 ms |
| G3 | If a laptop containing work data is lost or stolen, how quickly must it be reported and to which email address? | answer | answered | 0.88 | PASS | 2629 ms |
| G4 | How many minutes does the primary on-call engineer have to acknowledge a page? | answer | answered | 0.90 | PASS | 3037 ms |
| G5 | How often are production database backups taken, and how long are they kept? | answer | answered | 0.76 | PASS | 12047 ms |
| N1 | What is the company's pet insurance policy? | refuse | no_answer (model_declined) | 0.28 | PASS | 13441 ms |
| N2 | Who won the 2022 FIFA World Cup? | refuse | no_answer (low_relevance) | 0.07 | PASS | 3485 ms |

## Answers

**G1.** Employees receive 24 days of paid annual leave each year, and up to 8 unused days can be carried forward into the next year [1].

**G2.** The hotel reimbursement limit is INR 7,500 per night in metro cities [1].

**G3.** It must be reported within 2 hours to security@northwind.example[1]

**G4.** The primary on-call engineer must acknowledge a page within 5 minutes [1].

**G5.** Production database backups are taken every 6 hours and are retained for 35 days [1].

**N1.** I couldn't find an answer to that in the provided documents.

**N2.** I couldn't find an answer to that in the provided documents.

## How to read these numbers

- A chunk is relevant when it contains the gold evidence sentence from the source document.
- Precision@3 is naturally low when only one chunk holds the fact, because up to 3 chunks are returned.
- Answer success uses keyword matching, not a human or model judge, so it is strict about wording and blind to paraphrase.
- The index is small, so recall is easier to achieve than it would be on a large corpus.
