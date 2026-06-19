  require('dotenv').config();
const express = require('express');
  const cors = require('cors');
  const multer = require('multer');
  const path = require('path');
  const crypto = require('crypto');
  const { extractText } = require('./services/ocr');
  const { chunkText, chunkByLayout } = require('./services/chunker');
  const { getEmbeddings } = require('./services/embedding');
  const { initCollections, upsertVectors, search, COLLECTIONS } = require('./services/qdrant');
  const { generateAnswer } = require('./services/llm');
  const { saveToHistory, getRelevantHistory } = require('./services/chatHistory');

  const app = express();
  const PORT = 8000;

  // Configure multer
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => {
      const uniqueName = Date.now() + '-' + file.originalname;
      cb(null, uniqueName);
    }
  });

  const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
      const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, allowed.includes(ext));
    }
  });

  app.use(cors());
  app.use(express.json());

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Ingest endpoint
app.post('/ingest', upload.array('images', 10), async (req, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No images provided' });
      }

      const results = [];

      for (const file of req.files) {
        console.log(`Processing: ${file.filename}`);

        // OCR
        const ocrResult = await extractText(file.path);

        // Chunk
        let chunks;
        if (ocrResult.detailed && ocrResult.detailed.length > 0) {
          chunks = chunkByLayout(ocrResult.detailed);
        } else {
          chunks = chunkText(ocrResult.plain_text);
        }

        if (chunks.length === 0) {
          results.push({ filename: file.filename, status: 'skipped', reason: 'No text extracted' });
          continue;
        }

        // Embed
        const vectors = await getEmbeddings(chunks);

        // Store
        const points = chunks.map((chunk, i) => ({
          id: crypto.randomUUID(),
          vector: vectors[i],
          payload: {
            text: chunk,
            source: file.filename,
            timestamp: Date.now()
          }
        }));

        await upsertVectors(COLLECTIONS.DOCUMENTS, points);

        results.push({
          filename: file.filename,
          status: 'ingested',
          chunks: chunks.length
        });
      }

      res.json({ status: 'completed', results });

    } catch (error) {
      console.error('Ingest error:', error);
      res.status(500).json({ error: error.message });
    }
  });
  // Query endpoint
  app.post('/query', async (req, res) => {
    try {
      const { question, sessionId} = req.body;
      const portkeyKey = req.body.portkeyKey || process.env.PORTKEY_API_KEY;

      if (!question || !sessionId ) {
        return res.status(400).json({
          error: 'Missing required fields: question, sessionId'
        });
      }

      console.log('1. Embedding question...');
      const questionVector = (await getEmbeddings([question]))[0];

      console.log('2. Searching documents...');
      const docResults = await search(COLLECTIONS.DOCUMENTS, questionVector, 3);
      const context = docResults.map(r => r.payload.text).join('\n\n');

      console.log('3. Getting relevant chat history...');
      const history = await getRelevantHistory(sessionId, question);

      console.log('4. Generating answer...');
      const answer = await generateAnswer(context, history, question);

      console.log('5. Saving to chat history...');
      await saveToHistory(sessionId, question, answer);

      res.json({
        answer,
        sources: docResults.map(r => ({
          text: r.payload.text.slice(0, 100) + '...',
          source: r.payload.source,
          score: r.score
        }))
      });

    } catch (error) {
      console.error('Query error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Initialize and start server
  async function start() {
    await initCollections();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }

  start();