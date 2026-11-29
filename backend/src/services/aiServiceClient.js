const axios = require('axios');
const env = require('../config/environment');

class AIServiceClient {
  constructor() {
    this.baseURL = (env.AI_SERVICE_URL || '').replace(/\/+$/, '');
    this.secret = env.AI_SERVICE_SECRET;
  }

  ensureConfigured() {
    if (!this.baseURL) {
      const err = new Error('AI service is not configured.');
      err.statusCode = 503;
      err.expose = true;
      throw err;
    }
  }

  toPublicError(err) {
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      const timeoutErr = new Error('The AI service timed out while processing your request. Please retry.');
      timeoutErr.statusCode = 504;
      timeoutErr.expose = true;
      return timeoutErr;
    }
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND' || !err.response) {
      const unavailableErr = new Error('The AI service is temporarily unreachable. Please retry in a moment.');
      unavailableErr.statusCode = 503;
      unavailableErr.expose = true;
      return unavailableErr;
    }
    if (err.response.status === 401 || err.response.status === 503) {
      const upstreamErr = new Error('AI service authentication or availability check failed.');
      upstreamErr.statusCode = 503;
      upstreamErr.expose = true;
      return upstreamErr;
    }
    return err;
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
    throw this.toPublicError(lastError);
  }

  async chat({ query, conversationId, documentIds = [], topK = 8, retrievalMode = null }) {
    this.ensureConfigured();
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
    this.ensureConfigured();
    const payload = {
      query,
      conversation_id: conversationId,
      document_ids: documentIds,
      top_k: topK
    };
    if (retrievalMode) {
      payload.retrieval_mode = retrievalMode;
    }
    try {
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
    } catch (err) {
      throw this.toPublicError(err);
    }
  }

  async deleteDocument(documentId, conversationId) {
    this.ensureConfigured();
    try {
      const response = await axios.delete(`${this.baseURL}/api/v1/documents/${documentId}`, {
        params: { conversation_id: conversationId },
        headers: {
          'x-service-secret': this.secret
        },
        timeout: 10000
      });
      return response.data;
    } catch (err) {
      throw this.toPublicError(err);
    }
  }
}

module.exports = new AIServiceClient();

