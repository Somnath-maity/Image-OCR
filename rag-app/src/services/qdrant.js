const { QdrantClient } = require('@qdrant/js-client-rest');

  const client = new QdrantClient({ host: 'localhost', port: 6333 });

  const COLLECTIONS = {
    DOCUMENTS: 'documents',
    CHAT_HISTORY: 'chat_history'
  };

  const VECTOR_SIZE = 384; // all-MiniLM-L6-v2 output size

  async function initCollections() {
    for (const collection of Object.values(COLLECTIONS)) {
      const exists = await client.collectionExists(collection);

      if (!exists.exists) {
        await client.createCollection(collection, {
          vectors: {
            size: VECTOR_SIZE,
            distance: 'Cosine'
          }
        });
        console.log(`Created collection: ${collection}`);
      } else {
        console.log(`Collection exists: ${collection}`);
      }
    }
  }

  async function upsertVectors(collection, points) {
    await client.upsert(collection, { points });
  }

  async function search(collection, vector, limit = 3, filter = null) {
    const searchParams = {
      vector,
      limit,
      with_payload: true
    };

    if (filter) {
      searchParams.filter = filter;
    }

    const results = await client.search(collection, searchParams);
    return results;
  }

  module.exports = {
    client,
    COLLECTIONS,
    initCollections,
    upsertVectors,
    search
  };