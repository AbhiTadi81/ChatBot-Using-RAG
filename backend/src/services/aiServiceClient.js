const axios = require('axios');
const FormData = require('form-data');
const env = require('../config/environment');

class AIServiceClient {
  constructor() {
    this.baseURL = env.AI_SERVICE_URL;
    this.secret = env.AI_SERVICE_SECRET;
  }

  async checkHealth() {
    try {
      const response = await axios.get(`${this.baseURL}/health`, { timeout: 4000 });
      return response.data;
    } catch (err) {
      return { status: 'unreachable', error: err.message };
    }
  }

  async uploadDocument(fileBuffer, filename, mimeType, documentId = null, namespace = null) {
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

    const response = await axios.post(`${this.baseURL}/api/v1/documents/upload`, form, {
      headers: {
        ...form.getHeaders(),
        'x-service-secret': this.secret
      },
      maxBodyLength: 50 * 1024 * 1024,
      timeout: 60000
    });

    return response.data;
  }

  async chat({ query, documentIds = [], namespace = null, topK = 5 }) {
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

