import api from './api';

export const documentService = {
  async uploadDocument(file, conversationId, onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('conversationId', conversationId);

    const res = await api.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      timeout: 120000,
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percentCompleted);
        }
      }
    });

    return res.data;
  },

  async getDocuments(conversationId) {
    const res = await api.get('/documents', {
      params: conversationId ? { conversationId } : {}
    });
    return res.data;
  },

  async getDocumentStatus(id) {
    const res = await api.get(`/documents/${id}/status`);
    return res.data;
  },

  async reprocessDocument(id) {
    const res = await api.post(`/documents/${id}/reprocess`);
    return res.data;
  },

  async deleteDocument(id) {
    const res = await api.delete(`/documents/${id}`);
    return res.data;
  }
};
