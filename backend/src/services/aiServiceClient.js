const axios = require('axios');
const env = require('../config/environment');

class AIServiceClient {
  constructor() {
    this.baseURL = (env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
    this.secret = env.AI_SERVICE_SECRET;
  }

  /**
   * Retries an async operation on transient connection errors (e.g. during Render cold start).
   */
  async withRetry(operation, maxRetries = 2, delayMs = 1500) {
    let lastError;
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        return await operation();
      } catch (err) {
        lastError = err;
        const isTransient =
          err.code === 'ECONNREFUSED' ||
          err.code === 'ETIMEDOUT' ||
          err.code === 'ENOTFOUND' ||
          (err.response && [502, 503, 504].includes(err.response.status));

        if (attempt <= maxRetries && isTransient) {
          console.warn(`[AI Service Client] Request failed with ${err.code || err.response?.status}. Retrying in ${delayMs}ms (attempt ${attempt}/${maxRetries})...`);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          delayMs *= 1.5;
        } else {
          break;
        }
      }
    }
    throw lastError;
  }

  async chat({ query, conversationId, documentIds = [], topK = 8, retrievalMode = null }) {
    const payload = {
      query,
      conversation_id: conversationId,
      document_ids: documentIds,
      top_k: topK
    };
    if (retrievalMode) {
      payload.retrieval_mode = retrievalMode;
    }
    const makeRequest = async () => {
      const response = await axios.post(
        `${this.baseURL}/api/v1/chat`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'x-service-secret': this.secret
          },
          timeout: 60000
        }
      );
      return response.data;
    };

    return this.withRetry(makeRequest, 1, 1000);
  }

  async streamChat({ query, conversationId, documentIds = [], topK = 8, retrievalMode = null }) {
    const payload = {
      query,
      conversation_id: conversationId,
      document_ids: documentIds,
      top_k: topK
    };
    if (retrievalMode) {
      payload.retrieval_mode = retrievalMode;
    }
    const response = await axios.post(
      `${this.baseURL}/api/v1/chat/stream`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'x-service-secret': this.secret
        },
        responseType: 'stream',
        timeout: 90000
      }
    );
    return response.data; // Node.js Readable Stream
  }

  async deleteDocument(documentId, conversationId) {
    const response = await axios.delete(`${this.baseURL}/api/v1/documents/${documentId}`, {
      params: { conversation_id: conversationId },
      headers: {
        'x-service-secret': this.secret
      },
      timeout: 10000
    });
    return response.data;
  }
}

module.exports = new AIServiceClient();

