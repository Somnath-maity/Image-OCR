const EMBEDDING_SERVICE_URL = 'http://localhost:8001';

  async function getEmbeddings(texts) {
    const fetch = (await import('node-fetch')).default;

    const response = await fetch(`${EMBEDDING_SERVICE_URL}/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts })
    });

    if (!response.ok) {
      throw new Error(`Embedding failed: ${response.statusText}`);
    }

    const result = await response.json();
    return result.vectors;
  }

  module.exports = { getEmbeddings };