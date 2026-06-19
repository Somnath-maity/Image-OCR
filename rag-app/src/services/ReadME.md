 A Retrieval-Augmented Generation (RAG) system that processes images, extracts text, stores them as vectors, and answers
  questions using an LLM.

  ## Architecture Diagram

  ┌──────────────────────────────────────────────────────────────────────────────┐
  │  USER                                                                        │
  │  │                                                                           │
  │  ├── POST /ingest (upload image)                                             │
  │  └── POST /query (ask question)                                              │
  └──────────────────────────────────────────────────────────────────────────────┘
                      │
                      ▼
  ┌──────────────────────────────────────────────────────────────────────────────┐
  │  RAG-APP (Node.js/Express) - Port 8000                                       │
  │                                                                              │
  │  Main application that orchestrates the entire pipeline.                     │
  │                                                                              │
  │  Endpoints:                                                                  │
  │  ├── GET  /health     → Health check                                         │
  │  ├── POST /ingest     → Upload image, extract text, store vectors            │
  │  └── POST /query      → Search vectors, generate answer with LLM             │
  │                                                                              │
  │  Services:                                                                   │
  │  ├── ocr.js           → Calls embedding-service for OCR                      │
  │  ├── chunker.js       → Splits text into chunks (layout-aware)               │
  │  ├── embedding.js     → Calls embedding-service for vectors                  │
  │  ├── qdrant.js        → Stores/retrieves vectors from Qdrant                 │
  │  ├── llm.js           → Calls Portkey/LLM for answer generation              │
  │  └── chatHistory.js   → Manages conversation history in Qdrant               │
  └──────────────────────────────────────────────────────────────────────────────┘
                      │
          ┌───────────┴───────────┐
          ▼                       ▼
  ┌─────────────────────┐  ┌─────────────────────────────────────────────────────┐
  │  QDRANT             │  │  EMBEDDING-SERVICE (Python/FastAPI) - Port 8001     │
  │  Port 6333          │  │                                                     │
  │                     │  │  Handles all ML/AI processing:                      │
  │  Vector database    │  │                                                     │
  │  that stores:       │  │  Endpoints:                                         │
  │                     │  │  ├── GET  /health  → Health check                   │
  │  Collections:       │  │  ├── POST /ocr     → EasyOCR text extraction        │
  │  ├── documents      │  │  └── POST /embed   → sentence-transformers vectors  │
  │  │   (image text)   │  │                                                     │
  │  └── chat_history   │  │  Models loaded:                                     │
  │      (Q&A pairs)    │  │  ├── EasyOCR (for image text extraction)            │
  │                     │  │  └── all-MiniLM-L6-v2 (for embeddings)              │
  └─────────────────────┘  └─────────────────────────────────────────────────────┘
                                          │
                                          ▼
                           ┌─────────────────────────────┐
                           │  PORTKEY / LLM              │
                           │                             │
                           │  External LLM service for   │
                           │  generating answers.        │
                           │                             │
                           │  Called only during /query  │
                           │  Uses user's API key        │
                           └─────────────────────────────┘

  ## Component Details

  ### 1. RAG-APP (Node.js) - Port 8000

  **Purpose:** Main application server that handles user requests and orchestrates the pipeline.

  **Why Node.js?**
  - Good for I/O-bound operations
  - Easy REST API development

  **Endpoints:**

  | Endpoint | Method | Purpose |
  |----------|--------|---------|
  | `/health` | GET | Verify server is running |
  | `/ingest` | POST | Upload image → OCR → Chunk → Embed → Store |
  | `/query` | POST | Question → Search → LLM → Answer |

  **Services:**

  | Service | Purpose |
  |---------|---------|
  | `ocr.js` | Sends images to embedding-service for text extraction |
  | `chunker.js` | Splits extracted text into smaller chunks with overlap |
  | `embedding.js` | Sends text to embedding-service for vector conversion |
  | `qdrant.js` | Manages vector storage and retrieval |
  | `llm.js` | Sends prompts to Portkey/LLM for answer generation |
  | `chatHistory.js` | Stores and retrieves conversation history |

  ---

  ### 2. EMBEDDING-SERVICE (Python/FastAPI) - Port 8001

  **Purpose:** Handles all ML/AI processing that requires Python libraries.

  **Why separate service?**
  - Python has better ML libraries (sentence-transformers, EasyOCR)
  - 5-10x faster than JavaScript equivalents
  - Isolates heavy dependencies in a container

  **Endpoints:**

  | Endpoint | Method | Purpose |
  |----------|--------|---------|
  | `/health` | GET | Verify service is running |
  | `/ocr` | POST | Extract text from images using EasyOCR |
  | `/embed` | POST | Convert text to vectors using sentence-transformers |

  **Models loaded:**

  | Model | Purpose | Size |
  |-------|---------|------|
  | EasyOCR | Text extraction from images | ~100 MB |
  | all-MiniLM-L6-v2 | Text to 384-dim vectors | ~80 MB |

  **Why EasyOCR?**
  - Layout-aware (preserves text positions)
  - Better than Tesseract for complex layouts
  - Returns bounding boxes for spatial chunking

  ---

  ### 3. QDRANT - Port 6333

  **Purpose:** Vector database for storing and searching embeddings.

  **Why Qdrant?**
  - Purpose-built for vector search
  - Simple REST API
  - Good JavaScript client
  - Supports filtering (for sessionId, etc.)

  **Collections:**

  | Collection | Stores | Fields |
  |------------|--------|--------|
  | `documents` | Image text chunks | text, source, timestamp, vector |
  | `chat_history` | Q&A pairs | text, sessionId, question, answer, timestamp, vector |

  **Key operations:**

  | Operation | Purpose |
  |-----------|---------|
  | `upsert` | Store new vectors |
  | `search` | Find similar vectors (cosine similarity) |
  | `filter` | Narrow search by metadata (e.g., sessionId) |

  ---

  ### 4. PORTKEY / LLM (External)

  **Purpose:** Generate natural language answers based on retrieved context.

  **Why Portkey?**
  - Your organization's gateway to LLMs
  - Handles routing, rate limiting, logging
  - Abstracts provider (Claude, GPT, etc.)

  **Called only during `/query`:**
  - Receives: context (from Qdrant) + question + chat history
  - Returns: natural language answer

  ---

  ## Data Flows

  ### Ingest Flow (POST /ingest)

  Image Upload
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 1. PREPROCESSING                                            │
  │    Image saved to uploads/ folder                           │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 2. OCR (embedding-service /ocr)                             │
  │    EasyOCR extracts text + bounding boxes                   │
  │    Returns: { plain_text, detailed: [{text, bbox}, ...] }   │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 3. CHUNKING (chunker.js)                                    │
  │    Layout-aware splitting using bounding boxes              │
  │    Groups text by rows, respects visual structure           │
  │    Returns: ["chunk1", "chunk2", ...]                       │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 4. EMBEDDING (embedding-service /embed)                     │
  │    sentence-transformers converts text to vectors           │
  │    Returns: [[0.1, 0.2, ...], [0.3, 0.1, ...], ...]         │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 5. STORAGE (Qdrant)                                         │
  │    Stores in 'documents' collection:                        │
  │    { id, vector, payload: {text, source, timestamp} }       │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  Response: { status, filename, chunks, preview }

  ### Query Flow (POST /query)

  Question + sessionId + portkeyKey
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 1. EMBED QUESTION (embedding-service /embed)                │
  │    Convert question to vector                               │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 2. SEARCH DOCUMENTS (Qdrant)                                │
  │    Find top 3 similar chunks from 'documents'               │
  │    Uses cosine similarity                                   │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 3. SEARCH CHAT HISTORY (Qdrant)                             │
  │    Find relevant past Q&A from 'chat_history'               │
  │    Filtered by sessionId                                    │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 4. GENERATE ANSWER (Portkey/LLM)                            │
  │    Send: context + history + question                       │
  │    Receive: natural language answer                         │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ 5. SAVE TO HISTORY (Qdrant)                                 │
  │    Store Q&A pair in 'chat_history' collection              │
  │    Tagged with sessionId for future retrieval               │
  └─────────────────────────────────────────────────────────────┘
       │
       ▼
  Response: { answer, sources }

  ---

  ## Why This Architecture?

  ### Microservices Separation

  | Decision | Reason |
  |----------|--------|
  | rag-app in Node.js | Your familiarity, good for APIs |
  | embedding-service in Python | Better ML libraries, faster processing |
  | Qdrant as separate service | Purpose-built vector DB, scalable |

  ### Headless API

  | Benefit | Why |
  |---------|-----|
  | No UI dependency | Frontend can be built separately |
  | Multiple clients | Same API serves web, mobile, CLI |
  | Easy testing | Use curl, Postman directly |

  ### Chat History RAG

  | vs Sliding Window | Benefit |
  |-------------------|---------|
  | Retrieves relevant history | Not just recent N messages |
  | Scales to long conversations | Doesn't grow token cost |
  | Cross-session learning | Can reference old conversations |

  ---

  ## Port Summary

  | Service | Port | Health Check |
  |---------|------|--------------|
  | rag-app | 8000 | `curl http://localhost:8000/health` |
  | embedding-service | 8001 | `curl http://localhost:8001/health` |
  | Qdrant | 6333 | `curl http://localhost:6333/health` |

  ---

  ## Tech Stack

  | Component | Technology |
  |-----------|------------|
  | Main app | Node.js, Express |
  | ML service | Python, FastAPI |
  | OCR | EasyOCR |
  | Embeddings | sentence-transformers (all-MiniLM-L6-v2) |
  | Vector DB | Qdrant |
  | LLM Gateway | Portkey |
  | Containers | Docker, docker-compose |
  | Runtime | Rancher Desktop |

  ---

  ## Project Structure

  rag-project/
  ├── docker-compose.yml          # Container orchestration
  │
  ├── embedding-service/          # Python ML service
  │   ├── Dockerfile
  │   ├── requirements.txt
  │   └── main.py
  │
  └── rag-app/                    # Node.js main app
      ├── package.json
      ├── .env                    # API keys (gitignored)
      ├── uploads/                # Uploaded images
      └── src/
          ├── index.js            # Express server + routes
          └── services/
              ├── ocr.js          # Calls /ocr endpoint
              ├── chunker.js      # Text splitting logic
              ├── embedding.js    # Calls /embed endpoint
              ├── qdrant.js       # Vector DB operations
              ├── llm.js          # Portkey/LLM calls
              └── chatHistory.js  # Chat history management