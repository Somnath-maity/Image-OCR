const crypto = require('crypto');
  const { getEmbeddings } = require('./embedding');
  const { upsertVectors, search, COLLECTIONS } = require('./qdrant');

  async function saveToHistory(sessionId, question, answer) {
    const text = `Q: ${question}\nA: ${answer}`;
    const vectors = await getEmbeddings([text]);

    const point = {
      id: crypto.randomUUID(),
      vector: vectors[0],
      payload: {
        text,
        sessionId,
        question,
        answer,
        timestamp: Date.now()
      }
    };

    await upsertVectors(COLLECTIONS.CHAT_HISTORY, [point]);
  }

  async function getRelevantHistory(sessionId, question, limit = 3) {
    const vectors = await getEmbeddings([question]);

    const results = await search(
      COLLECTIONS.CHAT_HISTORY,
      vectors[0],
      limit,
      {
        must: [{ key: 'sessionId', match: { value: sessionId } }]
      }
    );

    return results.map(r => r.payload.text).join('\n\n');
  }

  module.exports = { saveToHistory, getRelevantHistory };