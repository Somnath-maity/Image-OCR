# Local RAG System

A local Retrieval-Augmented Generation system that processes images via OCR, stores extracted text as vector embeddings, and answers questions using an LLM with full context retrieval. Built with a microservices architecture running on Docker.

## Architecture

The system is a headless API (no UI) composed of three services:

| Service | Stack | Port | Description |
|---------|-------|------|-------------|
| rag-app | Node.js / Express | 8000 | Main API server, orchestrates the pipeline |
| embedding-service | Python / FastAPI | 8001 | OCR (EasyOCR) and embeddings (sentence-transformers) |
| Qdrant | Vector database | 6333 | Stores document and chat history vectors |

The LLM is Claude, accessed via Portkey (AWS Bedrock).

**Hybrid deployment:** rag-app runs locally via Node.js; embedding-service and Qdrant run in Docker containers.

### Data Flow

**Ingest (image to vectors):**

Image upload → EasyOCR (text + bounding boxes) → Layout-aware chunking → Embedding (all-MiniLM-L6-v2) → Store in Qdrant



**Query (question to answer):**

Question → Embed → Search documents collection
→ Search chat_history (filtered by sessionId)
→ Combine context → Send to LLM → Save Q&A to chat_history → Return answer



### Qdrant Collections

- **documents** - Stores chunked text extracted from images
- **chat_history** - Stores Q&A pairs per session, enabling RAG over conversation history

## Project Structure

rag-project/
├── docker-compose.yml
├── embedding-service/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── main.py
└── rag-app/
├── package.json
├── .env
├── uploads/
└── src/
├── index.js
└── services/
├── ocr.js
├── chunker.js
├── embedding.js
├── qdrant.js
├── llm.js
└── chatHistory.js



## Prerequisites

- Rancher Desktop (or any Docker-compatible runtime)
- Node.js (v18+)
- A Portkey API key configured with AWS Bedrock access

## Setup

### 1. Configure environment variables

Create `rag-app/.env`:

```env
PORTKEY_API_KEY=your-api-key
PORTKEY_BASE_URL=Your Base URL/ Slug(If using portkey AI Gatweay)
PORTKEY_MODEL=@aws-bedrock-use2/global.anthropic.claude-opus-4-5-20251101-v1:0
2. Start Docker services

docker-compose up -d
This starts the embedding-service and Qdrant.

3. Install and start rag-app

cd rag-app
npm install
node src/index.js
4. Verify all services

curl http://localhost:8000/health
curl http://localhost:6333/health
curl http://localhost:8001/health
API Reference
GET /health
Health check endpoint.

Response:


{ "status": "ok" }
POST /ingest
Upload one or more images for text extraction and vector storage.

Single image:


curl -X POST http://localhost:8000/ingest -F "image=@document.png"
Multiple images:


curl -X POST http://localhost:8000/ingest -F "images=@img1.jpg" -F "images=@img2.jpg"
Response:


{
  "status": "ingested",
  "filename": "1717590000-document.png",
  "chunks": 4,
  "preview": ["First chunk text...", "Second chunk text..."]
}
POST /query
Ask a question. Retrieves relevant document chunks and chat history, then generates an answer.

Request:


curl -X POST http://localhost:8000/query \
  -H "Content-Type: application/json" \
  -d '{"question": "What is shown in the image?", "sessionId": "session-1"}'
Response:


{
  "answer": "The image shows...",
  "sources": [
    { "text": "relevant chunk...", "source": "document.png", "score": 0.85 }
  ]
}
Tech Details
OCR: EasyOCR with bounding-box output for layout-aware text extraction
Chunking: Layout-aware chunking that respects spatial relationships in the source image
Embeddings: sentence-transformers all-MiniLM-L6-v2 (384-dimensional vectors)
Vector search: Qdrant with cosine similarity
LLM: Claude via Portkey gateway (AWS Bedrock backend)
Chat history: Stored as embedded Q&A pairs in Qdrant, filtered by session ID during retrieval
Shutdown

# Stop rag-app
Ctrl + C

# Stop Docker services
docker-compose down
Data persists in Docker volumes (Qdrant) and uploads/ folder.

