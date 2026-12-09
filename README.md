# Mini RAG

A small Retrieval-Augmented Generation app. Paste or upload text, it is chunked, embedded and stored in a **cloud-hosted vector database**. Ask a question and the app retrieves candidate chunks, **reranks** them, and has an LLM write a **grounded answer with inline citations** that map to the source passages shown below it.

- **Live app:** https://client-mayank231.vercel.app/
- **API:** https://mini-rag-api-iqk0.onrender.com/api/health
- **Repository:** https://github.com/Mayankkvv/mini-rag
- **Resume:** https://drive.google.com/file/d/1p0x4YhfYvmx4KcYRal7Pl2JfDzcUfmxz/view?usp=sharing

The app opens with two sample documents already indexed (a fictional employee handbook and an on-call runbook), so you can click an example question straight away.

## Features

- Paste text or upload a `.txt` / `.md` file; the index grows as you add documents
- Overlapping, heading-aware chunking with metadata (source, title, section, position)
- Top-k retrieval with **MMR** for diversity, then **Cohere Rerank**
- Answers with inline `[1]`, `[2]` citations that link to the exact passage
- Graceful **no-answer** handling (relevance gate before the LLM, plus a model-side refusal)
- Per-request timing breakdown, token counts and an estimated cost
- Rate limiting, request logging, an index size cap, and clear error messages

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser"]
    UI["React + Vite UI on Vercel"]
  end
  subgraph API["Express API on Render"]
    ING["Ingest: normalize, chunk, embed"]
    RET["Retrieve: embed query, top 20, MMR keeps 6"]
    RR["Rerank: keep top 3"]
    GEN["Generate: grounded prompt, citation check"]
  end
  Q[("Qdrant Cloud")]
  G["Gemini Embedding 2"]
  C["Cohere Rerank"]
  L["Groq LLM"]

  UI -->|"paste or upload text"| ING
  ING --> G
  ING -->|"upsert vectors + metadata"| Q
  UI -->|"question"| RET
  RET --> G
  RET -->|"vector search"| Q
  RET --> RR
  RR --> C
  RR --> GEN
  GEN --> L
  GEN -->|"answer, citations, metrics"| UI
```

**Ingestion:** normalize text, split into chunks, embed each chunk, delete any previous copy of the same document, upsert the new points.

**Query:** embed the question, fetch 20 candidates with their vectors, pick 6 with MMR, rerank them with Cohere and keep 3, then ask the LLM to answer only from those 3 numbered sources. The server checks the citations before returning anything.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS (hosted on Vercel) |
| Backend | Node.js, Express (hosted on Render, free plan) |
| Vector database | Qdrant Cloud (free cluster) |
| Embeddings | Google Gemini Embedding 2 (`gemini-embedding-2`, 768 dimensions) |
| Reranker | Cohere Rerank (`rerank-v3.5`) |
| LLM | Groq, `openai/gpt-oss-120b` |

## Vector index configuration

| Setting | Value |
| --- | --- |
| Collection | `mini_rag_chunks` |
| Dimensions | 768 (Gemini output dimensionality is set to match) |
| Distance | Cosine |
| Payload indexes | `docId`, `source` (keyword) |
| Capacity cap | 500 chunks (`MAX_INDEX_CHUNKS`) |

**Payload (metadata) stored with every chunk:** `docId`, `source`, `title`, `section`, `sections`, `position`, `totalChunks`, `tokenEstimate`, `text`, `ingestedAt`.

**Upsert strategy:** `docId` is the first 16 hex characters of the SHA-256 of the normalized text. Each point ID is a deterministic UUID derived from `docId` and the chunk index. Before inserting, the server deletes existing points with the same `docId`, so uploading the same document again replaces it instead of creating duplicates. The collection is created by `npm run init:db`.

## Chunking

| Parameter | Value |
| --- | --- |
| Chunk size | 1,000 tokens (estimated as characters divided by 4) |
| Overlap | 120 tokens (12%) |
| Split order | Markdown headings, then paragraphs, then sentences, then words |
| Embedding batch size | 20 chunks, with retries and exponential backoff |

Each chunk records the headings it covers, so a citation can say which part of a document it came from.

## Retrieval and reranking

| Stage | Setting |
| --- | --- |
| Vector search | Top 20 candidates, with vectors returned |
| MMR | lambda 0.7 (70% relevance, 30% diversity), keeps 6 |
| Reranker | Cohere `rerank-v3.5`, keeps 3 |
| Reranker input | `title - section` followed by the chunk text |
| Reranker failure | Falls back to vector order and flags it in the response |

## Answer generation

- Groq `openai/gpt-oss-120b`, temperature 0.1, low reasoning effort, 1,500 max completion tokens
- The prompt allows only facts from the numbered sources, requires a `[n]` citation after each fact, treats source text as untrusted, and asks for `NO_ANSWER` when the sources lack the answer
- **Relevance gate:** if the best rerank score is below 0.2, the LLM is not called at all
- **Citation check:** the server normalizes citation formats, removes any number that does not match a real source, retries once if there is no citation, and rejects an answer that cannot be tied to a source

## API

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Liveness check |
| `GET /api/keepalive` | Touches Qdrant (used by the scheduled keep-alive job) |
| `GET /api/documents/stats` | Collection name, number of chunks, dimensions |
| `POST /api/documents` | Body `{ text, title?, source? }`; chunks, embeds and stores a document |
| `POST /api/search` | Body `{ query }`; returns reranked chunks and timings, no LLM call |
| `POST /api/ask` | Body `{ query }`; returns answer, sources, pipeline details, usage, cost and timings |

Limits: 8 questions per minute and 5 uploads per minute per visitor address, 1,000 characters per question, 200,000 characters per document.

## Quick start (local)

Requirements: Node.js 20.19+ (or 22.12+), and free accounts at Qdrant Cloud, Google AI Studio, Cohere and Groq.

```bash
git clone https://github.com/Mayankkvv/mini-rag.git
cd mini-rag/server
npm install
cp .env.example .env
```

On Windows PowerShell use `Copy-Item .env.example .env`. Fill in the keys in `server/.env`, then:

```bash
npm run init:db
npm run ingest:sample
npm run dev
```

In a second terminal:

```bash
cd mini-rag/client
npm install
npm run dev
```

Open http://localhost:5173. The dev server proxies `/api` to `http://localhost:5000`.

| Script (in `server`) | What it does |
| --- | --- |
| `npm run init:db` | Tests the service keys and creates the collection and indexes |
| `npm run ingest:sample` | Indexes every `.md` file in `server/data` |
| `npm run eval` | Runs the evaluation and writes `server/eval/results.md` |
| `npm run dev` | Starts the API with auto-restart |

API keys stay on the server. `server/.env.example` lists every setting.

## Deployment

- **Backend:** Render web service, root directory `server`, build `npm install`, start `npm start`, health check `/api/health`. Environment variables are set in the Render dashboard.
- **Frontend:** Vercel, root directory `client`, with `VITE_API_URL` pointing at the Render URL.
- **CORS:** `CLIENT_ORIGIN` on the server lists the allowed frontend origins, separated by commas.
- **Keep-alive:** `.github/workflows/keepalive.yml` calls `/api/keepalive` every 10 minutes (repository variable `API_URL`). This avoids Render's idle spin-down and keeps the free Qdrant cluster active.

## Evaluation

`server/eval/gold.json` holds 5 question and answer pairs (3 from the handbook, 2 from the runbook), plus 2 questions that cannot be answered from the documents. Each answerable case names an evidence sentence; a chunk counts as relevant only if it contains it.

Latest run: Latest run (2026-12-09): answer success 5/5, recall@3 5/5, precision@1 100%, citation precision 100%, correct refusals 2/2.

Metrics: answer success (correct keywords and a relevant citation), recall@3, precision@1, precision@3, citation precision, and refusal accuracy. The full table, per-case results and the answers are in [`server/eval/results.md`](server/eval/results.md). Run it yourself with `npm run eval` from the `server` folder.

## Production-minded details

- Environment-based configuration with startup validation and a `.env.example`
- JSON request logs with a request ID, timings, token counts and outcome (the question text is never logged)
- Per-visitor rate limiting and an index size cap to protect free-tier quotas
- Timeouts and retries on every external call, and friendly error messages for the user
- Input limits and validation on every endpoint

## Remarks

**Limits and trade-offs**
- **Free-tier quotas.** The Cohere trial key allows 1,000 calls per month and about 10 rerank calls per minute, and is not licensed for commercial use. If it is exhausted the app falls back to vector order and says so. Groq and Gemini also have rate limits.
- **Cold starts.** Render's free plan sleeps after 15 minutes without traffic. The keep-alive job mitigates this, but a restart can still cause a slow first request.
- **Privacy.** Free-tier Gemini inputs may be used by Google to improve its products, and the index is shared and public. The UI warns users not to paste confidential text.
- **Estimates.** Token counts for chunking and cost are estimated (characters divided by 4), not tokenizer-exact. Cost figures use list prices, which change, and the real cost of this demo is $0 on free tiers.
- **No accounts.** There is a single shared index, no authentication and no per-user data. The rate limiter is in memory, so it resets when the server restarts.
- **Evaluation is small.** It has 7 questions over a 4-chunk sample index, uses keyword matching instead of a judge, and recall is easier on a small corpus than on a large one.
- **Plain text only.** There is no PDF or DOCX parsing.

**What I would do next**
- Per-user namespaces with authentication, and a delete-document endpoint
- PDF and DOCX ingestion
- Hybrid search (BM25 plus vectors) and metadata filters
- Streaming answers
- A larger evaluation set with an LLM judge and automated runs in CI
- A persistent rate limiter and response caching
- Tokenizer-accurate counts and tracing for each pipeline stage

## Acknowledgements

I built this with Claude acting as a coding tutor, and I reviewed and can explain each part. Libraries: Express, Qdrant JS client, Google GenAI SDK, React, Vite and Tailwind CSS. The sample documents are fictional.