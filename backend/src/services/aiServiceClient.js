const axios = require('axios');
const FormData = require('form-data');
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

  async checkHealth() {
    try {
      const response = await axios.get(`${this.baseURL}/health`, { timeout: 5000 });
      return response.data;
    } catch (err) {
      return { status: 'unreachable', error: err.message };
    }
  }

  async uploadDocument(fileBuffer, filename, mimeType, documentId = null, namespace = null, userId = null) {
    const makeRequest = async () => {
      const form = new FormData();
      form.append('file', fileBuffer, {
        filename,
        contentType: mimeType
      });
      if (documentId) {
        form.append('document_id', documentId);
      }
      if (namespace) {
        form.append('namespace', namespace);
      }
      if (userId) {
        form.append('user_id', userId);
      }

      const response = await axios.post(`${this.baseURL}/api/v1/documents/upload`, form, {
        headers: {
          ...form.getHeaders(),
          'x-service-secret': this.secret
        },
        maxBodyLength: 50 * 1024 * 1024,
        timeout: 90000 // 90s timeout for large multi-page PDF processing on Render
      });

      return response.data;
    };

    return this.withRetry(makeRequest, 2, 2000);
  }

  async chat({ query, documentIds = [], namespace = null, topK = 5 }) {
    const makeRequest = async () => {
      const response = await axios.post(
        `${this.baseURL}/api/v1/chat`,
        {
          query,
          document_ids: documentIds,
          namespace,
          top_k: topK
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'x-service-secret': this.secret
          },
          timeout: 45000
        }
      );
      return response.data;
    };

    return this.withRetry(makeRequest, 1, 1000);
  }

  async streamChat({ query, documentIds = [], namespace = null, topK = 5 }) {
    const response = await axios.post(
      `${this.baseURL}/api/v1/chat/stream`,
      {
        query,
        document_ids: documentIds,
        namespace,
        top_k: topK
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-service-secret': this.secret
        },
        responseType: 'stream',
        timeout: 60000
      }
    );
    return response.data; // Node.js Readable Stream
  }

  async deleteDocument(documentId, namespace = null) {
    try {
      const response = await axios.delete(`${this.baseURL}/api/v1/documents/${documentId}`, {
        params: { namespace },
        headers: {
          'x-service-secret': this.secret
        },
        timeout: 10000
      });
      return response.data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
}

module.exports = new AIServiceClient();

